import { MediaDetail, Rating } from "@/types/MediaDetail";

export function names(value: unknown): string[] {
  const values = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  return values.map((item) => typeof item === "string" ? item : item?.name)
    .filter((name): name is string => typeof name === "string" && name.trim() !== "" && name !== "N/A")
    .map((name) => name.trim());
}

/** One response shape for fresh, cached and failed enrichment paths. */
export function normalizeMedia(data: Record<string, unknown>, mediaType: "movie" | "tv"): MediaDetail {
  const tmdbId = String(data.tmdbId ?? data.id);
  const ratings: Rating[] = Array.isArray(data.ratings)
    ? data.ratings.filter((rating) => rating && typeof rating.Source === "string" && typeof rating.Value === "string" && rating.Source !== "TMDB")
    : [];
  if (typeof data.vote_average === "number") ratings.push({ Source: "TMDB", Value: `${data.vote_average.toFixed(1)}/10` });
  return { ...data, id: tmdbId, tmdbId, media_type: mediaType,
    genres: names(data.genres), countries: names(data.countries ?? data.production_countries), ratings } as MediaDetail;
}
