// app/api/watchlists/[watchlistId]/items/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { InputError, readJson, mediaIdentity, textField, inputErrorResponse } from "@/lib/validation/api";
import { watchlistFields } from "@/lib/validation/watchlist";
import { addWatchlistItem, refreshWatchlist } from "@/lib/watchlistWrites";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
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

  try {
    const limit = await rateLimit(`watchlist-add:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const item = { ...watchlistFields(body), ...mediaIdentity(body.mediaType, body.tmdbId) };
    return NextResponse.json(await addWatchlistItem(watchlistId, session.user.id, item));
  } catch (error) {
    return inputErrorResponse(error) ?? NextResponse.json({ error: "Failed to add item" }, { status: 500 });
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

  try {
    const limit = await rateLimit(`watchlist-refresh:${session.user.id}`, 5, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request, 2_000_000);
    if (!Array.isArray(body.mediaItems) || body.mediaItems.length > 500) throw new InputError("Expected at most 500 media items");
    const items = body.mediaItems.map((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new InputError("Invalid media item");
      return { id: textField(value.id, "Item ID", 100), ...watchlistFields(value) };
    });
    if (new Set(items.map((item) => item.id)).size !== items.length) throw new InputError("Duplicate item IDs");
    return NextResponse.json({ data: await refreshWatchlist(watchlistId, session.user.id, items) });
  } catch (error) {
    return inputErrorResponse(error) ?? NextResponse.json({ error: "Failed to refresh watchlist" }, { status: 500 });
  }
}
