-- AlterTable: add as nullable, backfill existing rows, then enforce NOT NULL.
-- The cache is preserved (re-enriching ~6k rows would burn the limited OMDB quota);
-- rows we can't classify default to "movie" and self-correct on their next
-- TTL refresh, which is no worse than the pre-migration collision behavior.
ALTER TABLE "CachedEnrichedMedia" ADD COLUMN "mediaType" TEXT;

-- 1) Backfill from user interaction tables where the type is unambiguous
UPDATE "CachedEnrichedMedia" c
SET "mediaType" = sub.mt
FROM (
  SELECT "tmdbId", MIN(mt) AS mt
  FROM (
    SELECT "tmdbId", "mediaType" AS mt FROM "WatchlistMedia"
    UNION
    SELECT "tmdbId", "mediaType" FROM "MediaRating"
    UNION
    SELECT "tmdbId", "mediaType" FROM "MediaReview"
    UNION
    SELECT "tmdbId", "mediaType" FROM "DiscussionMessage"
  ) t
  GROUP BY "tmdbId"
  HAVING COUNT(DISTINCT mt) = 1
) sub
WHERE c."tmdbId" = sub."tmdbId";

-- 2) Heuristic: OMDB marks series with TV ratings ("TV-MA") or year ranges ("2008–2013")
UPDATE "CachedEnrichedMedia"
SET "mediaType" = 'tv'
WHERE "mediaType" IS NULL
  AND ("rated" LIKE 'TV%' OR "year" LIKE '%–%');

-- 3) Default the rest to movie
UPDATE "CachedEnrichedMedia"
SET "mediaType" = 'movie'
WHERE "mediaType" IS NULL;

ALTER TABLE "CachedEnrichedMedia" ALTER COLUMN "mediaType" SET NOT NULL;

-- DropIndex
DROP INDEX "CachedEnrichedMedia_tmdbId_key";

-- DropIndex
DROP INDEX "CachedEnrichedMedia_tmdbId_idx";

-- CreateIndex (cannot collide: rows were previously unique on tmdbId alone)
CREATE UNIQUE INDEX "CachedEnrichedMedia_tmdbId_mediaType_key" ON "CachedEnrichedMedia"("tmdbId", "mediaType");

-- Remove orphaned rows (if any) so the new foreign keys can be created
DELETE FROM "MediaRating" WHERE "userId" NOT IN (SELECT "id" FROM "User");
DELETE FROM "Watchlist" WHERE "userId" NOT IN (SELECT "id" FROM "User");

-- AddForeignKey
ALTER TABLE "MediaRating" ADD CONSTRAINT "MediaRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Watchlist" ADD CONSTRAINT "Watchlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Watchlist_userId_idx" ON "Watchlist"("userId");

-- CreateIndex
CREATE INDEX "MediaReview_mediaType_tmdbId_idx" ON "MediaReview"("mediaType", "tmdbId");

-- CreateIndex
CREATE INDEX "DiscussionMessage_mediaType_tmdbId_idx" ON "DiscussionMessage"("mediaType", "tmdbId");
