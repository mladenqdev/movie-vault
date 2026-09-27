import { mediaIdentity, inputErrorResponse } from "@/lib/validation/api";
// app/api/media/[media]/[id]/route.ts

import { NextResponse } from "next/server";
import { getEnrichedMediaData } from "@/lib/helpers/mediaEnrichment";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

export const GET = async (request: Request, context: unknown) => {
  const { params } = context as { params: { media: string; id: string } };
  const { media, id } = await Promise.resolve(params);

  if (media !== "movie" && media !== "tv") {
    return NextResponse.json({ error: "Invalid media type" }, { status: 400 });
  }

  try {
    mediaIdentity(media, id);
    const tmdbRes = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}?api_key=${TMDB_API_KEY}&append_to_response=videos,credits,external_ids`, { signal: AbortSignal.timeout(8000) }
    );
    if (!tmdbRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch TMDB data" },
        { status: 500 }
      );
    }
    const tmdbData = await tmdbRes.json();

    // use enrichment function to handle OMDB data and caching
    const enrichedData = await getEnrichedMediaData(tmdbData, media);

    return NextResponse.json(enrichedData);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error fetching detail data:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};
