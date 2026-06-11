import { NextResponse } from "next/server";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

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

    // fetch top rated movies/shows from TMDB
    const tmdbUrl = `https://api.themoviedb.org/3/${mediaType}/top_rated?api_key=${TMDB_API_KEY}&language=en-US&page=1`;

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      console.error("TMDB API error:", data);
      return NextResponse.json(
        { error: data.status_message || "Failed to fetch TMDB data" },
        { status: res.status }
      );
    }

    // add media_type to each result since it's not included in top_rated endpoint
    const results = data.results.map((item: MediaDetail) => ({
      ...item,
      media_type: mediaType,
    }));

    // enrich results with OMDB data and cache them
    const enrichedResults = await Promise.all(
      results.map((item: MediaDetail) =>
        getEnrichedMediaData(item as MediaDetail, mediaType)
      )
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Top Rated fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
