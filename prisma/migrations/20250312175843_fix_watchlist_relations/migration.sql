-- DropForeignKey
ALTER TABLE "Upvote" DROP CONSTRAINT "Upvote_watchlistId_fkey";

-- DropForeignKey
ALTER TABLE "WatchlistMedia" DROP CONSTRAINT "WatchlistMedia_watchlistId_fkey";

-- AddForeignKey
ALTER TABLE "WatchlistMedia" ADD CONSTRAINT "WatchlistMedia_watchlistId_fkey" FOREIGN KEY ("watchlistId") REFERENCES "Watchlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Upvote" ADD CONSTRAINT "Upvote_watchlistId_fkey" FOREIGN KEY ("watchlistId") REFERENCES "Watchlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
