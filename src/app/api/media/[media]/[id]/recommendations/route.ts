import { mediaIdentity, inputErrorResponse } from "@/lib/validation/api";
// app/api/media/[media]/[id]/recommendations/route.ts

import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getEnrichedMediaList } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// same for every user — compute once an hour per title, not per request
// (thrown errors are not cached, so failures don't stick)
const getRecommendationsData = unstable_cache(
  async (media: "movie" | "tv", id: string) => {
    const res = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}/recommendations?api_key=${TMDB_API_KEY}`, { signal: AbortSignal.timeout(8000) }
    );

    if (!res.ok) {
      throw new Error("Failed to fetch recommendations from TMDB");
    }

    const data = await res.json();

    // add media_type to each result since recommendations endpoint doesn't include it
    const results = data.results.map((item: MediaDetail) => ({
      ...item,
      media_type: media,
    }));

    // use enrichment function to handle OMDB data and caching
    const enrichedResults = await getEnrichedMediaList(results, () => media);

    return {
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    };
  },
  ["tmdb-recommendations"],
  { revalidate: 3600 }
);

export async function GET(request: Request, context: unknown) {
  try {
    const { params } = context as { params: { media: string; id: string } };
    const { media, id } = await Promise.resolve(params);
    mediaIdentity(media, id);

    if (media !== "movie" && media !== "tv") {
      return NextResponse.json(
        { error: "Invalid media type" },
        { status: 400 }
      );
    }

    if (!TMDB_API_KEY) {
      console.error("Missing TMDB API key");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    return NextResponse.json(await getRecommendationsData(media, id));
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error in recommendations route:", error);
    return NextResponse.json(
      { error: "Failed to fetch recommendations" },
      { status: 500 }
    );
  }
}
