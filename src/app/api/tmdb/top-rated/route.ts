import { mediaTypeValue, inputErrorResponse } from "@/lib/validation/api";
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getEnrichedMediaList } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// TMDB's /top_rated lets brand-new titles with a few hundred votes but an
// inflated average outrank all-time classics. We fix that with an IMDb-style
// Bayesian weighted rating and a small vote floor, so the list actually reads
// as "top rated" instead of "whatever got review-bombed upward this week".
const RANK_CONFIG = {
  movie: { voteFloor: 1000, m: 3000 },
  tv: { voteFloor: 1000, m: 2000 },
} as const;

async function fetchPage(mediaType: "movie" | "tv", page: number) {
  const url = `https://api.themoviedb.org/3/${mediaType}/top_rated?api_key=${TMDB_API_KEY}&language=en-US&page=${page}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.status_message || "Failed to fetch TMDB data");
  }
  return data;
}

// same for every user — compute once an hour, not per request
// (thrown errors are not cached, so failures don't stick)
const getTopRatedData = unstable_cache(
  async (mediaType: "movie" | "tv") => {
    const { voteFloor, m } = RANK_CONFIG[mediaType];

    // pull a richer pool (three pages) so re-ranking has real classics to
    // surface even after the vote floor removes low-vote recent titles
    const [p1, p2, p3] = await Promise.all([
      fetchPage(mediaType, 1),
      fetchPage(mediaType, 2),
      fetchPage(mediaType, 3),
    ]);

    const pool = [
      ...((p1.results as MediaDetail[]) || []),
      ...((p2.results as MediaDetail[]) || []),
      ...((p3.results as MediaDetail[]) || []),
    ].filter((item) => (item.vote_count ?? 0) >= voteFloor);

    // C = mean rating across the pool (the "prior" every title is pulled toward)
    const C =
      pool.reduce((sum, item) => sum + (item.vote_average ?? 0), 0) /
      (pool.length || 1);

    const ranked = pool
      .map((item) => {
        const v = item.vote_count ?? 0;
        const R = item.vote_average ?? 0;
        // weighted rating: WR = (v/(v+m))*R + (m/(v+m))*C
        const weighted = (v / (v + m)) * R + (m / (v + m)) * C;
        return { item, weighted };
      })
      .sort((a, b) => b.weighted - a.weighted)
      .slice(0, 20)
      .map(({ item }) => ({ ...item, media_type: mediaType }));

    // enrich only the titles we actually keep, to bound OMDB lookups
    const enrichedResults = await getEnrichedMediaList(ranked, () => mediaType);

    return {
      page: 1,
      results: enrichedResults,
      total_pages: p1.total_pages,
      total_results: p1.total_results,
    };
  },
  ["tmdb-top-rated"],
  { revalidate: 3600 }
);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mediaType = mediaTypeValue(searchParams.get("mediaType"));

    if (!TMDB_API_KEY) {
      console.error("Missing TMDB API key");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    return NextResponse.json(await getTopRatedData(mediaType));
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Top Rated fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
