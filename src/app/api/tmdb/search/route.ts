// app/api/tmdb/search/route.ts

import { NextResponse } from "next/server";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") || "";

  if (!TMDB_API_KEY) {
    return NextResponse.json(
      { error: "Missing TMDB API key" },
      { status: 500 }
    );
  }

  try {
    // Fetch TMDB multi-search results
    const tmdbUrl = `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(
      query
    )}&page=1`;

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data.status_message || "Failed to fetch TMDB data" },
        { status: res.status }
      );
    }

    // Filter results to only movies and TV shows
    const filteredResults = data.results.filter(
      (item: MediaDetail) =>
        item.media_type === "movie" || item.media_type === "tv"
    );

    // Enrich each result with OMDB data and cache it
    const enrichedResults = await Promise.all(
      filteredResults.map((item: MediaDetail) => getEnrichedMediaData(item))
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Failed to fetch search results" },
      { status: 500 }
    );
  }
}
