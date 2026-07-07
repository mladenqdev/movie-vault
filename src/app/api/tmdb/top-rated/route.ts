import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getEnrichedMediaList } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// same for every user — compute once an hour, not per request
// (thrown errors are not cached, so failures don't stick)
const getTopRatedData = unstable_cache(
  async (mediaType: "movie" | "tv") => {
    const tmdbUrl = `https://api.themoviedb.org/3/${mediaType}/top_rated?api_key=${TMDB_API_KEY}&language=en-US&page=1`;

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.status_message || "Failed to fetch TMDB data");
    }

    // add media_type to each result since it's not included in top_rated endpoint
    const results = data.results.map((item: MediaDetail) => ({
      ...item,
      media_type: mediaType,
    }));

    // enrich results with OMDB data and cache them
    const enrichedResults = await getEnrichedMediaList(
      results,
      () => mediaType
    );

    return {
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    };
  },
  ["tmdb-top-rated"],
  { revalidate: 3600 }
);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mediaType: "movie" | "tv" =
      searchParams.get("mediaType") === "tv" ? "tv" : "movie";

    if (!TMDB_API_KEY) {
      console.error("Missing TMDB API key");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    return NextResponse.json(await getTopRatedData(mediaType));
  } catch (error) {
    console.error("Top Rated fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
