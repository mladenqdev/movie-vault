// src/app/api/reviews/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mediaType = searchParams.get("mediaType");
  const tmdbId = searchParams.get("tmdbId");
  const user = searchParams.get("user");

  try {
    let whereClause = {};

    // Case 1: Get current user's reviews for all media (My Reviews page)
    if (!mediaType && !tmdbId) {
      whereClause = { userId: session.user.id };
    }
    // Case 2: Get current user's review for specific media
    else if (mediaType && tmdbId && user === "true") {
      whereClause = {
        userId: session.user.id,
        mediaType,
        tmdbId,
      };
    }
    // Case 3: Get all reviews for specific media
    else if (mediaType && tmdbId) {
      whereClause = {
        mediaType,
        tmdbId,
      };
    } else {
      return NextResponse.json(
        { error: "Invalid query parameters" },
        { status: 400 }
      );
    }

    // Fetch reviews with the constructed where clause
    const reviews = await prisma.mediaReview.findMany({
      where: whereClause,
      include: {
        user: true,
        upvotes: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Add ratings to the reviews
    const reviewsWithRatings = await Promise.all(
      reviews.map(
        async (review: {
          userId: string;
          mediaType: string;
          tmdbId: string;
          user: { id: string; email: string | null; username: string | null };
        }) => {
          const ratingRecord = await prisma.mediaRating.findUnique({
            where: {
              userId_mediaType_tmdbId: {
                userId: review.userId,
                mediaType: review.mediaType,
                tmdbId: review.tmdbId,
              },
            },
          });

          return {
            ...review,
            rating: ratingRecord?.rating ?? null,
          };
        }
      )
    );

    // If requesting a single user review, return the first item or null
    if (mediaType && tmdbId && user === "true") {
      return NextResponse.json(reviewsWithRatings[0] || null);
    }

    return NextResponse.json(reviewsWithRatings);
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

// create or update a review
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { mediaType, tmdbId, title, content } = body;

    if (!mediaType || !tmdbId || !title) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const userId = session.user?.id;
    if (!userId) {
      return NextResponse.json(
        { error: "User not found in session" },
        { status: 401 }
      );
    }

    // check if a review already exists for this user and media
    const existingReview = await prisma.mediaReview.findUnique({
      where: {
        userId_mediaType_tmdbId: { userId, mediaType, tmdbId },
      },
    });

    let review;
    if (existingReview) {
      // update the existing review
      review = await prisma.mediaReview.update({
        where: {
          userId_mediaType_tmdbId: { userId, mediaType, tmdbId },
        },
        data: { title, content },
      });
    } else {
      // create a new review
      review = await prisma.mediaReview.create({
        data: { userId, mediaType, tmdbId, title, content },
      });
    }
    return NextResponse.json(review);
  } catch (error) {
    console.error("Error saving review:", error);
    return NextResponse.json(
      { error: "Failed to save review" },
      { status: 500 }
    );
  }
}
