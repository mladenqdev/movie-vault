import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function POST(request: Request, context: unknown) {
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2) Check if the watchlist exists
    const watchlist = await prisma.watchlist.findUnique({
      where: { id: watchlistId },
      include: { upvotes: true },
    });
    if (!watchlist) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // 3) Optionally forbid user from upvoting their own watchlist
    if (watchlist.userId === session.user.id) {
      return NextResponse.json(
        { error: "Cannot upvote your own watchlist" },
        { status: 400 }
      );
    }

    // 4) Check if user already upvoted
    const existingUpvote = await prisma.upvote.findUnique({
      where: {
        // The unique compound index on (userId, watchlistId)
        userId_watchlistId: {
          userId: session.user.id,
          watchlistId: watchlist.id,
        },
      },
    });
    if (existingUpvote) {
      return NextResponse.json({ error: "Already upvoted" }, { status: 400 });
    }

    // 5) Create the upvote
    await prisma.upvote.create({
      data: {
        userId: session.user.id,
        watchlistId: watchlist.id,
      },
    });

    // 6) Return updated upvote count
    // Re-query the watchlist with upvotes
    const updated = await prisma.watchlist.findUnique({
      where: { id: watchlist.id },
      include: { upvotes: true },
    });
    const upvoteCount = updated?.upvotes.length || 0;

    return NextResponse.json({ upvoteCount });
  } catch (error) {
    console.error("Upvote error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
