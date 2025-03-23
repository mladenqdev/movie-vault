// app/api/upvotes/route.ts

import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

type UpvoteRequest = {
  targetType: "watchlist" | "review";
  targetId: string;
};

export async function POST(request: Request) {
  // 1. Verify authentication
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2. Parse and validate request body
    const body: UpvoteRequest = await request.json();
    const { targetType, targetId } = body;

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

    // 3. Handle watchlist upvote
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

      // Prevent self-upvoting
      if (watchlist.userId === session.user.id) {
        return NextResponse.json(
          { error: "Cannot upvote your own watchlist" },
          { status: 400 }
        );
      }

      // Check for existing upvote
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

      // Create upvote
      await prisma.upvote.create({
        data: {
          userId: session.user.id,
          watchlistId: targetId,
        },
      });

      // Return updated upvote count
      const updatedWatchlist = await prisma.watchlist.findUnique({
        where: { id: targetId },
        include: { upvotes: true },
      });

      return NextResponse.json({
        upvoteCount: updatedWatchlist?.upvotes.length || 0,
      });
    }

    // 4. Handle review upvote
    if (targetType === "review") {
      // Check if review exists
      const review = await prisma.mediaReview.findUnique({
        where: { id: targetId },
      });

      if (!review) {
        return NextResponse.json(
          { error: "Review not found" },
          { status: 404 }
        );
      }

      // Prevent self-upvoting
      if (review.userId === session.user.id) {
        return NextResponse.json(
          { error: "Cannot upvote your own review" },
          { status: 400 }
        );
      }

      // Check for existing upvote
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

      // Create upvote
      await prisma.upvote.create({
        data: {
          userId: session.user.id,
          reviewId: targetId,
        },
      });

      // Return updated upvote count
      const updatedReview = await prisma.mediaReview.findUnique({
        where: { id: targetId },
        include: { upvotes: true },
      });

      return NextResponse.json({
        upvoteCount: updatedReview?.upvotes.length || 0,
      });
    }
  } catch (error) {
    console.error("Error handling upvote:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
