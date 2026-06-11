import { NextResponse } from "next/server";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

export const dynamic = "force-dynamic";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mediaType = searchParams.get("mediaType") || "movie";

    if (!TMDB_API_KEY) {
      console.error("Missing TMDB API key");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const tmdbUrl = `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_API_KEY}&language=en-US`;

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      console.error("TMDB API error:", data);
      return NextResponse.json(
        { error: data.status_message || "Failed to fetch TMDB data" },
        { status: res.status }
      );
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
    const enrichedResults = await Promise.all(
      results.map((item) =>
        getEnrichedMediaData(item, item.media_type as "movie" | "tv")
      )
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Trending fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
