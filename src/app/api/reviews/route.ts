import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// src/app/api/reviews/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

import { publicUserSelect as safeUserSelect } from "@/lib/publicUser";
import { readJson, queryInteger, queryBoolean, mediaIdentity, textField, inputErrorResponse } from "@/lib/validation/api";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mediaType = searchParams.get("mediaType");
  const tmdbId = searchParams.get("tmdbId");
  const user = searchParams.get("user");

  // opt-in pagination: when ?page is present, return a paginated object;
  // otherwise keep the legacy array response for existing callers
  const pageParam = searchParams.get("page");
  const isPaginated = pageParam !== null;
  try {
    const page = queryInteger(pageParam, "page", 1, 10000);
    const pageSize = queryInteger(searchParams.get("pageSize"), "pageSize", 10, 50);
    queryBoolean(user, "user");
    if (mediaType !== null || tmdbId !== null) mediaIdentity(mediaType, tmdbId);
    let whereClause = {};

    // case 1: get current user's reviews for all media (My Reviews page)
    if (!mediaType && !tmdbId) {
      whereClause = { userId: session.user.id };
    }
    // case 2: get current user's review for specific media
    else if (mediaType && tmdbId && user === "true") {
      whereClause = {
        userId: session.user.id,
        mediaType,
        tmdbId,
      };
    }
    // case 3: get all reviews for specific media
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

    const isSingleUserReview = Boolean(mediaType && tmdbId && user === "true");

    // total only needed for paginated list responses
    const totalCount =
      isPaginated && !isSingleUserReview
        ? await prisma.mediaReview.count({ where: whereClause })
        : 0;

    // fetch reviews with the constructed where clause
    const reviews = await prisma.mediaReview.findMany({
      where: whereClause,
      include: {
        user: { select: safeUserSelect },
        upvotes: true,
      },
      orderBy: { createdAt: "desc" },
      ...(isPaginated && !isSingleUserReview
        ? { skip: (page - 1) * pageSize, take: pageSize }
        : {}),
    });

    // add ratings in a single batched query (no N+1 findUnique per review)
    const ratingRecords = reviews.length
      ? await prisma.mediaRating.findMany({
          where: {
            OR: reviews.map((r) => ({
              userId: r.userId,
              mediaType: r.mediaType,
              tmdbId: r.tmdbId,
            })),
          },
        })
      : [];
    const ratingMap = new Map(
      ratingRecords.map((r) => [
        `${r.userId}:${r.mediaType}:${r.tmdbId}`,
        r.rating,
      ])
    );

    const reviewsWithRatings = reviews.map((review) => ({
      ...review,
      rating:
        ratingMap.get(
          `${review.userId}:${review.mediaType}:${review.tmdbId}`
        ) ?? null,
    }));

    // if requesting a single user review, return the first item or null
    if (isSingleUserReview) {
      return NextResponse.json(reviewsWithRatings[0] || null);
    }

    if (isPaginated) {
      return NextResponse.json({
        reviews: reviewsWithRatings,
        totalCount,
        page,
        pageSize,
        hasMore: page * pageSize < totalCount,
      });
    }

    return NextResponse.json(reviewsWithRatings);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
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
    const limit = await rateLimit(`reviews:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const { mediaType, tmdbId } = mediaIdentity(body.mediaType, body.tmdbId);
    const title = textField(body.title, "Title", 300);
    const content = textField(body.content ?? "", "Content", 10000, 0);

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
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error saving review:", error);
    return NextResponse.json(
      { error: "Failed to save review" },
      { status: 500 }
    );
  }
}
