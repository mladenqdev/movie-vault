// app/api/watchlists/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const allFlag = searchParams.get("all");

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    let watchlists;
    if (allFlag) {
      // case 1: return all watchlists from all users
      watchlists = await prisma.watchlist.findMany({
        orderBy: {
          createdAt: "desc",
        },
        include: {
          mediaItems: true,
          upvotes: true,
        },
      });
    } else {
      // case 2: return only the watchlists for the current user
      watchlists = await prisma.watchlist.findMany({
        where: { userId: session.user.id },
        include: { mediaItems: true, upvotes: true },
      });
    }

    return NextResponse.json(watchlists);
  } catch (error) {
    console.error("Error fetching watchlists:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { title, description } = await request.json();
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  try {
    // create a new watchlist
    const watchlist = await prisma.watchlist.create({
      data: {
        userId: session.user.id,
        title,
        description,
        lastUpdated: new Date(),
      },
    });

    return NextResponse.json(watchlist);
  } catch (error) {
    console.error("Error creating watchlist:", error);
    return NextResponse.json(
      { error: "Failed to create watchlist" },
      { status: 500 }
    );
  }
}
