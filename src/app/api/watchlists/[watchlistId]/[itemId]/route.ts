// app/api/watchlists/[watchlistId]/[itemId]/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function DELETE(request: Request, context: unknown) {
  const { params } = context as {
    params: { watchlistId: string; itemId: string };
  };
  const { watchlistId, itemId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Ensure the specified watchlist exists and belongs to the user.
  const watchlist = await prisma.watchlist.findUnique({
    where: { id: watchlistId },
  });
  if (!watchlist) {
    return NextResponse.json({ error: "Watchlist not found" }, { status: 404 });
  }
  if (watchlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 3. Check that the media item exists and is part of this watchlist.
  const item = await prisma.watchlistMedia.findUnique({
    where: { id: itemId },
  });
  if (!item || item.watchlistId !== watchlistId) {
    return NextResponse.json(
      { error: "Media item not found in this watchlist" },
      { status: 404 }
    );
  }

  try {
    // 4. Delete the media item.
    const deletedItem = await prisma.watchlistMedia.delete({
      where: { id: itemId },
    });
    return NextResponse.json(deletedItem);
  } catch (error) {
    console.error("Error deleting watchlist media item:", error);
    return NextResponse.json(
      { error: "Failed to delete item" },
      { status: 500 }
    );
  }
}
