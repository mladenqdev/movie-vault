import { readJson, textField, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// app/api/upvotes/route.ts

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST(request: Request) {
  // verify authentication
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`upvotes:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const targetId = textField(body.targetId, "Target ID", 100);
    const targetType = body.targetType;

    if (!targetType || !targetId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (targetType !== "watchlist" && targetType !== "review") {
      return NextResponse.json(
        { error: "Invalid target type" },
        { status: 400 }
      );
    }

    // handle watchlist upvote
    if (targetType === "watchlist") {
      // Check if watchlist exists
      const watchlist = await prisma.watchlist.findUnique({
        where: { id: targetId },
      });

      if (!watchlist) {
        return NextResponse.json(
          { error: "Watchlist not found" },
          { status: 404 }
        );
      }

      // prevent self-upvoting
      if (watchlist.userId === session.user.id) {
        return NextResponse.json(
          { error: "Cannot upvote your own watchlist" },
          { status: 400 }
        );
      }

      // check for existing upvote
      const existingUpvote = await prisma.upvote.findUnique({
        where: {
          userId_watchlistId: {
            userId: session.user.id,
            watchlistId: targetId,
          },
        },
      });

      if (existingUpvote) {
        return NextResponse.json({ error: "Already upvoted" }, { status: 400 });
      }

      // create upvote
      await prisma.upvote.create({
        data: {
          userId: session.user.id,
          watchlistId: targetId,
        },
      });

      // return updated upvote count
      const updatedWatchlist = await prisma.watchlist.findUnique({
        where: { id: targetId },
        include: { upvotes: true },
      });

      return NextResponse.json({
        upvoteCount: updatedWatchlist?.upvotes.length || 0,
      });
    }

    // handle review upvote
    if (targetType === "review") {
      // check if review exists
      const review = await prisma.mediaReview.findUnique({
        where: { id: targetId },
      });

      if (!review) {
        return NextResponse.json(
          { error: "Review not found" },
          { status: 404 }
        );
      }

      // prevent self-upvoting
      if (review.userId === session.user.id) {
        return NextResponse.json(
          { error: "Cannot upvote your own review" },
          { status: 400 }
        );
      }

      // check for existing upvote
      const existingUpvote = await prisma.upvote.findUnique({
        where: {
          userId_reviewId: {
            userId: session.user.id,
            reviewId: targetId,
          },
        },
      });

      if (existingUpvote) {
        return NextResponse.json({ error: "Already upvoted" }, { status: 400 });
      }

      // create upvote
      await prisma.upvote.create({
        data: {
          userId: session.user.id,
          reviewId: targetId,
        },
      });

      // return updated upvote count
      const updatedReview = await prisma.mediaReview.findUnique({
        where: { id: targetId },
        include: { upvotes: true },
      });

      return NextResponse.json({
        upvoteCount: updatedReview?.upvotes.length || 0,
      });
    }
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    if (error instanceof Error && "code" in error && error.code === "P2002") return NextResponse.json({ error: "Already upvoted" }, { status: 409 });
    console.error("Error handling upvote:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
