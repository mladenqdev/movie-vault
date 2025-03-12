// app/api/watchlists/[watchlistId]/items/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET(request: Request, context: unknown) {
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);
  // 1. Verify the user is authenticated
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2. Fetch the watchlist by ID
    const watchlist = await prisma.watchlist.findUnique({
      where: { id: watchlistId },
      // 3. Include media items
      include: { mediaItems: true },
    });

    // 4. If not found, return 404
    if (!watchlist) {
      return NextResponse.json(
        { error: "Watchlist not found" },
        { status: 404 }
      );
    }

    // 6. Return the watchlist (with items) as JSON
    return NextResponse.json(watchlist);
  } catch (error) {
    console.error("Error fetching watchlist:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: unknown) {
  // 1. Verify the user is authenticated.
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse the request body.
  const { tmdbId, mediaType, title, posterPath, overview, ratings, released } =
    await request.json();

  // 3. Validate required fields.
  if (!tmdbId || !mediaType || !title || !posterPath) {
    return NextResponse.json(
      {
        error: "Missing required fields: tmdbId, mediaType, title, posterPath",
      },
      { status: 400 }
    );
  }

  // 4. Check that the specified watchlist exists.
  const watchlist = await prisma.watchlist.findUnique({
    where: { id: watchlistId },
  });
  if (!watchlist) {
    return NextResponse.json({ error: "Watchlist not found" }, { status: 404 });
  }

  // 5. Ensure the watchlist belongs to the logged-in user.
  if (watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // 6. Create a new media item in the watchlist.
    const newItem = await prisma.watchlistMedia.create({
      data: {
        watchlistId,
        tmdbId,
        mediaType,
        title,
        posterPath,
        overview,
        ratings, // Expecting a JSON object or array here.
        released, // A string representing the release year.
      },
    });
    return NextResponse.json(newItem);
  } catch (error) {
    console.error("Error adding item to watchlist:", error);
    return NextResponse.json(
      { error: "Failed to add item to watchlist" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: unknown) {
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2) Find the watchlist by ID
    const watchlist = await prisma.watchlist.findUnique({
      where: { id: watchlistId },
    });
    if (!watchlist) {
      return NextResponse.json(
        { error: "Watchlist not found" },
        { status: 404 }
      );
    }

    // 3) Check ownership
    if (watchlist.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // 4) Delete the watchlist
    await prisma.watchlist.delete({
      where: { id: watchlistId },
    });

    // 5) Return success
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting watchlist:", error);
    return NextResponse.json(
      { error: "Failed to delete watchlist" },
      { status: 500 }
    );
  }
}
