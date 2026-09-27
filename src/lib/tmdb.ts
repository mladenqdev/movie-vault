/**
 * Lightweight TMDB helpers for the AI assistant's tools.
 *
 * These are intentionally separate from the route-handler TMDB code (which also
 * does OMDB enrichment + DB caching). Here we only need small, compact payloads
 * to hand back to the model, so we hit TMDB directly and trim the fields.
 *
 * TMDB is free and already integrated in this app (TMDB_API_KEY), so grounding
 * the assistant in this data costs nothing and keeps answers current.
 */

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const BASE = "https://api.themoviedb.org/3";

type MediaType = "movie" | "tv";

interface RawMedia {
  id?: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
}

interface TrimmedMedia {
  id: number;
  media_type: MediaType;
  title: string;
  year: string | null;
  rating: number | null;
  votes: number | null;
  overview: string;
}

async function tmdbGet(
  path: string,
  params: Record<string, string> = {},
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  if (!TMDB_API_KEY) throw new Error("TMDB_API_KEY is not configured");

  const url = new URL(`${BASE}${path}`);
  url.searchParams.set("api_key", TMDB_API_KEY);
  url.searchParams.set("language", "en-US");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  // bound each call so a slow TMDB response can't stall the assistant loop
  const timeout = AbortSignal.timeout(8000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  requestSignal.throwIfAborted();
  {
    // no-store: we want fresh data (trending/new releases change often)
    const res = await fetch(url.toString(), {
      cache: "no-store",
      signal: requestSignal,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        (data && (data.status_message as string)) ||
          `TMDB request failed (${res.status})`
      );
    }
    return data;
  }
}

// TMDB genre-name → id, so the assistant can filter by "horror", "comedy", etc.
// Movie and TV use different genre sets.
const MOVIE_GENRES: Record<string, number> = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  "science fiction": 878,
  "sci-fi": 878,
  scifi: 878,
  "sci fi": 878,
  thriller: 53,
  war: 10752,
  western: 37,
};

const TV_GENRES: Record<string, number> = {
  action: 10759,
  "action & adventure": 10759,
  adventure: 10759,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  kids: 10762,
  mystery: 9648,
  news: 10763,
  reality: 10764,
  "sci-fi": 10765,
  scifi: 10765,
  "science fiction": 10765,
  "sci-fi & fantasy": 10765,
  fantasy: 10765,
  soap: 10766,
  talk: 10767,
  war: 10768,
  "war & politics": 10768,
  western: 37,
};

function genreNameToId(mediaType: MediaType, name: string): number | null {
  const key = name.trim().toLowerCase();
  const table = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  return table[key] ?? null;
}

function trim(item: RawMedia, fallbackType?: MediaType): TrimmedMedia | null {
  const media_type = (item.media_type as MediaType) || fallbackType;
  if (media_type !== "movie" && media_type !== "tv") return null;
  const date = item.release_date || item.first_air_date || "";
  const overview = (item.overview || "").trim();
  return {
    id: item.id as number,
    media_type,
    title: item.title || item.name || "Untitled",
    year: date ? date.slice(0, 4) : null,
    rating: typeof item.vote_average === "number" ? Math.round(item.vote_average * 10) / 10 : null,
    votes: typeof item.vote_count === "number" ? item.vote_count : null,
    overview: overview.length > 300 ? overview.slice(0, 300) + "…" : overview,
  };
}

/** Search movies and/or TV shows by title. */
export async function searchMedia(
  query: string,
  mediaType: "movie" | "tv" | "all" = "all",
  signal?: AbortSignal
): Promise<TrimmedMedia[]> {
  if (!query || !query.trim()) return [];
  const data = await tmdbGet("/search/multi", { query: query.trim() }, signal);
  const results = ((data.results as RawMedia[]) || [])
    .map((r) => trim(r))
    .filter((r): r is TrimmedMedia => r !== null)
    .filter((r) => mediaType === "all" || r.media_type === mediaType);
  return results.slice(0, 8);
}

/** What's trending right now (day or week). */
export async function getTrending(
  mediaType: "movie" | "tv" | "all" = "all",
  timeWindow: "day" | "week" = "week",
  signal?: AbortSignal
): Promise<TrimmedMedia[]> {
  const data = await tmdbGet(`/trending/${mediaType}/${timeWindow}`, {}, signal);
  const results = ((data.results as RawMedia[]) || [])
    .map((r) => trim(r, mediaType === "all" ? undefined : mediaType))
    .filter((r): r is TrimmedMedia => r !== null);
  return results.slice(0, 10);
}

/** All-time top rated movies or TV shows. */
export async function getTopRated(mediaType: MediaType, signal?: AbortSignal): Promise<TrimmedMedia[]> {
  const data = await tmdbGet(`/${mediaType}/top_rated`, { page: "1" }, signal);
  const results = ((data.results as RawMedia[]) || [])
    .map((r) => trim(r, mediaType))
    .filter((r): r is TrimmedMedia => r !== null);
  return results.slice(0, 10);
}

/**
 * Discover titles by year / sorting — e.g. "best movies of 2026".
 * `minVotes` sets the vote-count floor: TMDB's own ratings let brand-new
 * titles with a few hundred votes outrank all-time classics, so a higher
 * floor (e.g. 1000) keeps the list to well-known, popular titles.
 */
export async function discoverMedia(opts: {
  mediaType: MediaType;
  year?: number;
  sortBy?: string;
  minVotes?: number;
  genre?: string;
}, signal?: AbortSignal): Promise<TrimmedMedia[] | { error: string }> {
  const { mediaType, year, sortBy, minVotes, genre } = opts;
  // a genre + year query is already narrow, so use a lower floor there to
  // avoid empty results; keep a stricter floor for broad "best of <year>".
  const params: Record<string, string> = {
    sort_by: sortBy || "vote_average.desc",
    "vote_count.gte": String(minVotes ?? (genre ? 150 : 500)),
    page: "1",
  };
  if (year) {
    if (mediaType === "movie") params.primary_release_year = String(year);
    else params.first_air_date_year = String(year);
  }
  if (genre) {
    const id = genreNameToId(mediaType, genre);
    if (id === null) {
      return {
        error: `Unknown ${mediaType} genre "${genre}". Known movie genres: ${Object.keys(
          MOVIE_GENRES
        ).join(", ")}.`,
      };
    }
    params.with_genres = String(id);
  }
  const data = await tmdbGet(`/discover/${mediaType}`, params, signal);
  const results = ((data.results as RawMedia[]) || [])
    .map((r) => trim(r, mediaType))
    .filter((r): r is TrimmedMedia => r !== null);
  return results.slice(0, 10);
}

interface MediaDetails extends TrimmedMedia {
  genres: string[];
  runtime: number | null;
  seasons: number | null;
  episodes: number | null;
  directors: string[];
  cast: string[];
  status: string | null;
}

/** Full details for one title, including director/creators and top cast. */
export async function getMediaDetails(
  mediaType: MediaType,
  id: number,
  signal?: AbortSignal
): Promise<MediaDetails | { error: string }> {
  const data = await tmdbGet(`/${mediaType}/${id}`, {
    append_to_response: "credits",
  }, signal);

  const base = trim({ ...(data as RawMedia), media_type: mediaType }, mediaType);
  if (!base) return { error: "Not found" };

  const genres = ((data.genres as Array<{ name?: string }>) || [])
    .map((g) => g.name)
    .filter((n): n is string => Boolean(n));

  const credits = (data.credits as { cast?: Array<{ name?: string }>; crew?: Array<{ name?: string; job?: string }> }) || {};
  const cast = (credits.cast || [])
    .slice(0, 6)
    .map((c) => c.name)
    .filter((n): n is string => Boolean(n));

  let directors: string[] = [];
  if (mediaType === "movie") {
    directors = (credits.crew || [])
      .filter((c) => c.job === "Director")
      .map((c) => c.name)
      .filter((n): n is string => Boolean(n));
  } else {
    directors = ((data.created_by as Array<{ name?: string }>) || [])
      .map((c) => c.name)
      .filter((n): n is string => Boolean(n));
  }

  return {
    ...base,
    genres,
    runtime: (data.runtime as number) ?? null,
    seasons: (data.number_of_seasons as number) ?? null,
    episodes: (data.number_of_episodes as number) ?? null,
    directors,
    cast,
    status: (data.status as string) ?? null,
  };
}
