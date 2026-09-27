-- Local-first migration. No rows are deleted or rewritten.
-- Existing duplicate identities cause this statement to fail safely.
-- Production execution requires a separate read-only duplicate review and approval.
CREATE UNIQUE INDEX "watchlist_media_identity_unique"
ON "WatchlistMedia"("watchlistId", "mediaType", "tmdbId");
