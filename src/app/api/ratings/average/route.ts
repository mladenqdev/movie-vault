import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mediaType = searchParams.get("mediaType");
    const tmdbId = searchParams.get("tmdbId");

    if (!mediaType || !tmdbId) {
      return NextResponse.json(
        { error: "Missing mediaType or tmdbId" },
        { status: 400 }
      );
    }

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
    console.error("Error fetching average rating:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
