import { mediaTypeValue, inputErrorResponse } from "@/lib/validation/api";
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getEnrichedMediaList } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

export const dynamic = "force-dynamic";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// same for every user — compute once an hour, not per request
// (thrown errors are not cached, so failures don't stick)
const getTrendingData = unstable_cache(
  async (mediaType: string) => {
    const tmdbUrl = `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_API_KEY}&language=en-US`;

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.status_message || "Failed to fetch TMDB data");
    }

    // filter results based on mediaType if specified
    // (always drop "person" results from trending/all)
    let results = (data.results as MediaDetail[]).filter(
      (item) => item.media_type === "movie" || item.media_type === "tv"
    );
    if (mediaType !== "all") {
      results = results.filter((item) => item.media_type === mediaType);
    }

    // enrich results with OMDB data and cache them
    const enrichedResults = await getEnrichedMediaList(
      results,
      (item) => item.media_type as "movie" | "tv"
    );

    return {
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    };
  },
  ["tmdb-trending"],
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

    return NextResponse.json(await getTrendingData(mediaType));
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Trending fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
