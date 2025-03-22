-- CreateTable
CREATE TABLE "CachedEnrichedMedia" (
    "id" TEXT NOT NULL,
    "tmdbId" TEXT NOT NULL,
    "imdbId" TEXT,
    "cast" TEXT,
    "released" TEXT,
    "countries" TEXT,
    "genres" TEXT,
    "director" TEXT,
    "writer" TEXT,
    "rated" TEXT,
    "year" TEXT,
    "ratings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CachedEnrichedMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CachedEnrichedMedia_tmdbId_key" ON "CachedEnrichedMedia"("tmdbId");

-- CreateIndex
CREATE INDEX "CachedEnrichedMedia_tmdbId_idx" ON "CachedEnrichedMedia"("tmdbId");
