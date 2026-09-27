import { mediaIdentity, inputErrorResponse } from "@/lib/validation/api";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { mediaType, tmdbId } = mediaIdentity(searchParams.get("mediaType"), searchParams.get("tmdbId"));

    // compute average
    const result = await prisma.mediaRating.aggregate({
      where: {
        mediaType,
        tmdbId,
      },
      _avg: {
        rating: true,
      },
    });

    const average = result._avg.rating ?? 0;

    return NextResponse.json({ average });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error fetching average rating:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
