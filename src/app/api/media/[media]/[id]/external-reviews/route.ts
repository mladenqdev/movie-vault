import { mediaIdentity, inputErrorResponse } from "@/lib/validation/api";
// app/api/media/[media]/[id]/external-reviews/route.ts

import { NextResponse } from "next/server";

export async function GET(request: Request, context: unknown) {
  try {
    const { params } = context as { params: { media: string; id: string } };
    const { media, id } = await Promise.resolve(params);
    mediaIdentity(media, id);

    const res = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}/reviews?api_key=${process.env.TMDB_API_KEY}`, { signal: AbortSignal.timeout(8000) }
    );

    if (!res.ok) {
      throw new Error("Failed to fetch reviews from TMDB");
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error in reviews route:", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}
