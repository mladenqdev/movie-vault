// app/api/watchlists/[watchlistId]/items/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { WatchlistMedia } from "@/types/Watchlist";
import prisma from "@/lib/prisma";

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
      // 3. Include media items ordered by creation date (newest first)
      include: {
        mediaItems: {
          orderBy: {
            createdAt: "asc",
          },
        },
        upvotes: true,
      },
    });

    // 4. If not found, return 404
    if (!watchlist) {
      return NextResponse.json(
        { error: "Watchlist not found" },
        { status: 404 }
      );
    }

    // 6. Return the watchlist (with items) as JSON
    return NextResponse.json({ data: watchlist });
  } catch (error) {
    console.error("Error fetching watchlist:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: unknown) {
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tmdbId, mediaType, title, posterPath, overview, ratings, released } =
    await request.json();

  // validate required fields.
  if (!tmdbId || !mediaType || !title || !posterPath) {
    return NextResponse.json(
      {
        error: "Missing required fields: tmdbId, mediaType, title, posterPath",
      },
      { status: 400 }
    );
  }

  // check that the specified watchlist exists.
  const watchlist = await prisma.watchlist.findUnique({
    where: { id: watchlistId },
  });
  if (!watchlist) {
    return NextResponse.json({ error: "Watchlist not found" }, { status: 404 });
  }

  // ensure the watchlist belongs to the logged-in user.
  if (watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // check if this media already exists in the watchlist
  const existingMedia = await prisma.watchlistMedia.findFirst({
    where: {
      watchlistId,
      tmdbId,
      mediaType,
    },
  });

  if (existingMedia) {
    return NextResponse.json(
      { error: "This media already exists in the watchlist" },
      { status: 400 }
    );
  }

  try {
    // create a new media item in the watchlist.
    const newItem = await prisma.watchlistMedia.create({
      data: {
        watchlistId,
        tmdbId,
        mediaType,
        title,
        posterPath,
        overview,
        ratings,
        released,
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
    // find the watchlist by ID
    const watchlist = await prisma.watchlist.findUnique({
      where: { id: watchlistId },
    });
    if (!watchlist) {
      return NextResponse.json(
        { error: "Watchlist not found" },
        { status: 404 }
      );
    }

    // check ownership
    if (watchlist.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // delete the watchlist
    await prisma.watchlist.delete({
      where: { id: watchlistId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting watchlist:", error);
    return NextResponse.json(
      { error: "Failed to delete watchlist" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, context: unknown) {
  // 1. Verify the user is authenticated
  const { params } = context as { params: { watchlistId: string } };
  const { watchlistId } = await Promise.resolve(params);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Check that the specified watchlist exists and belongs to user
  const watchlist = await prisma.watchlist.findUnique({
    where: { id: watchlistId },
  });
  if (!watchlist) {
    return NextResponse.json({ error: "Watchlist not found" }, { status: 404 });
  }
  if (watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 3. Parse the request body
  const { mediaItems, lastUpdated } = await request.json();

  try {
    // 4. Update the watchlist's lastUpdated timestamp
    await prisma.watchlist.update({
      where: { id: watchlistId },
      data: { lastUpdated: new Date(lastUpdated) },
    });

    // 5. Update each media item — scoped to this watchlist so a caller can't
    // pass item ids belonging to someone else's watchlist (updateMany with the
    // watchlistId guard is a no-op for rows outside this list)
    await Promise.all(
      mediaItems.map((item: WatchlistMedia) => {
        // Convert ratings to a format Prisma can handle
        const ratingsJson = item.ratings
          ? JSON.parse(JSON.stringify(item.ratings))
          : null;

        return prisma.watchlistMedia.updateMany({
          where: { id: item.id, watchlistId },
          data: {
            title: item.title,
            overview: item.overview,
            posterPath: item.posterPath,
            ratings: ratingsJson,
          },
        });
      })
    );

    // 6. Fetch and return the updated watchlist
    const updatedWatchlist = await prisma.watchlist.findUnique({
      where: { id: watchlistId },
      include: {
        mediaItems: {
          orderBy: {
            createdAt: "asc",
          },
        },
        upvotes: true,
      },
    });

    return NextResponse.json({ data: updatedWatchlist });
  } catch (error) {
    console.error("Error updating watchlist:", error);
    return NextResponse.json(
      { error: "Failed to update watchlist" },
      { status: 500 }
    );
  }
}
