import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { readJson, mediaIdentity, ratingValue, inputErrorResponse } from "@/lib/validation/api";
// app/api/ratings/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth"; // if using NextAuth
import { authOptions } from "@/lib/auth"; // your NextAuth config
import prisma from "@/lib/prisma";

// creates or updates the user's rating for a movie or TV show
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = await rateLimit(`ratings:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const { mediaType, tmdbId } = mediaIdentity(body.mediaType, body.tmdbId);
    const rating = ratingValue(body.rating);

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
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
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
    const { mediaType, tmdbId } = mediaIdentity(url.searchParams.get("mediaType"), url.searchParams.get("tmdbId"));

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
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("GET /api/ratings error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
