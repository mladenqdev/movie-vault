// app/api/tmdb/search/route.ts

import { NextResponse } from "next/server";
import { MediaDetail } from "@/types/MediaDetail";
import prisma from "@/lib/prisma";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";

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
    const tmdbUrl = `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(
      query
    )}`;

    const res = await fetch(tmdbUrl);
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

    // batch DB lookup first — one query instead of N
    const tmdbIds = results.map((item) => item.id.toString());
    const cachedItems = await prisma.cachedEnrichedMedia.findMany({
      where: { tmdbId: { in: tmdbIds } },
    });
    // tmdb ids are only unique per media type, so key by both
    const cacheMap = new Map(
      cachedItems.map((c) => [`${c.tmdbId}:${c.mediaType}`, c])
    );

    // use cache where available, enrich uncached items in parallel
    const enrichedResults = await Promise.all(
      results.map((item) => {
        const mediaType = item.media_type as "movie" | "tv";
        const cached = cacheMap.get(`${item.id}:${mediaType}`);
        if (cached) return Promise.resolve({ ...item, ...cached });
        return getEnrichedMediaData(item, mediaType);
      })
    );

    return NextResponse.json({ results: enrichedResults });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Failed to fetch search results" },
      { status: 500 }
    );
  }
}
