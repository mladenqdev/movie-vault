// app/api/media/[media]/[id]/recommendations/route.ts

import { NextResponse } from "next/server";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";
import { MediaDetail } from "@/types/MediaDetail";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

export async function GET(request: Request, context: unknown) {
  try {
    const { params } = context as { params: { media: string; id: string } };
    const { media, id } = await Promise.resolve(params);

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

    const res = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}/recommendations?api_key=${TMDB_API_KEY}`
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
    const enrichedResults = await Promise.all(
      results.map((item: MediaDetail) =>
        getEnrichedMediaData(item as MediaDetail, media)
      )
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Error in recommendations route:", error);
    return NextResponse.json(
      { error: "Failed to fetch recommendations" },
      { status: 500 }
    );
  }
}
