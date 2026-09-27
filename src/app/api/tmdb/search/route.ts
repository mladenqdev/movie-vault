import { textField, inputErrorResponse } from "@/lib/validation/api";
// app/api/tmdb/search/route.ts

import { NextResponse } from "next/server";
import { MediaDetail } from "@/types/MediaDetail";
import { getEnrichedMediaList } from "@/lib/helpers/mediaEnrichment";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = textField(searchParams.get("query"), "Query", 200);
    if (!TMDB_API_KEY) return NextResponse.json({ error: "Server configuration error" }, { status: 503 });
    const tmdbUrl = `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(
      query
    )}`;

    const res = await fetch(tmdbUrl, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data.status_message || "Failed to fetch TMDB data" },
        { status: res.status }
      );
    }

    // filter results to only movies and TV shows
    const results: MediaDetail[] = data.results.filter(
      (item: MediaDetail) =>
        item.media_type === "movie" || item.media_type === "tv"
    );

    const enrichedResults = await getEnrichedMediaList(
      results,
      (item) => item.media_type as "movie" | "tv"
    );

    return NextResponse.json({ results: enrichedResults });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Failed to fetch search results" },
      { status: 500 }
    );
  }
}
