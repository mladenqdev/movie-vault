import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { InputError } from "./validation/api";
import { watchlistFields } from "./validation/watchlist";

type Fields = ReturnType<typeof watchlistFields>;

async function lockOwnedList(tx: Prisma.TransactionClient, id: string, userId: string) {
  // Serialize writes per list without depending on a new production constraint.
  const rows = await tx.$queryRaw<Array<{ userId: string }>>`
    SELECT "userId" FROM "Watchlist" WHERE "id" = ${id} FOR UPDATE
  `;
  if (!rows.length) throw new InputError("Watchlist not found", 404);
  if (rows[0].userId !== userId) throw new InputError("Forbidden", 403);
}

export function addWatchlistItem(watchlistId: string, userId: string, item: Fields & { mediaType: string; tmdbId: string }) {
  return prisma.$transaction(async (tx) => {
    await lockOwnedList(tx, watchlistId, userId);
    const existing = await tx.watchlistMedia.findFirst({ where: { watchlistId, tmdbId: item.tmdbId, mediaType: item.mediaType } });
    if (existing) throw new InputError("This media already exists in the watchlist", 409);
    return tx.watchlistMedia.create({ data: { ...item, watchlistId } });
  });
}

export function refreshWatchlist(watchlistId: string, userId: string, items: Array<Fields & { id: string }>) {
  return prisma.$transaction(async (tx) => {
    await lockOwnedList(tx, watchlistId, userId);
    const count = await tx.watchlistMedia.count({ where: { watchlistId } });
    if (count !== items.length) throw new InputError("Watchlist changed during refresh. Please reload it", 409);
    for (const { id, ...data } of items) {
      const result = await tx.watchlistMedia.updateMany({ where: { id, watchlistId }, data });
      if (result.count !== 1) throw new InputError("A media item no longer belongs to this watchlist", 409);
    }
    await tx.watchlist.update({ where: { id: watchlistId }, data: { lastUpdated: new Date() } });
    return tx.watchlist.findUnique({ where: { id: watchlistId }, include: { mediaItems: { orderBy: { createdAt: "asc" } }, upvotes: true } });
  }, { timeout: 15000 });
}
