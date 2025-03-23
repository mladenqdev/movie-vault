// app/api/ratings/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth"; // if using NextAuth
import { PrismaClient } from "@prisma/client";
import { authOptions } from "@/lib/auth"; // your NextAuth config

const prisma = new PrismaClient();

// creates or updates the user's rating for a movie or TV show
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { mediaType, tmdbId, rating } = body;

    if (!mediaType || !tmdbId || typeof rating !== "number") {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    const userRating = await prisma.mediaRating.upsert({
      where: {
        userId_mediaType_tmdbId: {
          userId: session.user.id,
          mediaType,
          tmdbId,
        },
      },
      update: { rating },
      create: {
        userId: session.user.id,
        mediaType,
        tmdbId,
        rating,
      },
    });

    return NextResponse.json({ userRating });
  } catch (error) {
    console.error("POST /api/ratings error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// fetches the currently logged-in user's rating for a given media item
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const mediaType = url.searchParams.get("mediaType");
    const tmdbId = url.searchParams.get("tmdbId");

    if (!mediaType || !tmdbId) {
      return NextResponse.json(
        { error: "Missing parameters" },
        { status: 400 }
      );
    }

    const userRating = await prisma.mediaRating.findUnique({
      where: {
        userId_mediaType_tmdbId: {
          userId: session.user.id,
          mediaType,
          tmdbId,
        },
      },
    });

    return NextResponse.json({ userRating });
  } catch (error) {
    console.error("GET /api/ratings error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
