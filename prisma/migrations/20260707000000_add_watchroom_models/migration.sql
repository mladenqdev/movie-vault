-- CreateTable
CREATE TABLE "Watchroom" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "currentTmdbId" TEXT,
    "currentMediaType" TEXT,
    "currentImdbId" TEXT,
    "currentTitle" TEXT,
    "currentPosterPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Watchroom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchroomMember" (
    "id" TEXT NOT NULL,
    "watchroomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WatchroomMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchroomMessage" (
    "id" TEXT NOT NULL,
    "watchroomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mediaType" TEXT,
    "tmdbId" TEXT,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WatchroomMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Watchroom_creatorId_idx" ON "Watchroom"("creatorId");

-- CreateIndex
CREATE UNIQUE INDEX "WatchroomMember_watchroomId_userId_key" ON "WatchroomMember"("watchroomId", "userId");

-- CreateIndex
CREATE INDEX "WatchroomMember_userId_idx" ON "WatchroomMember"("userId");

-- CreateIndex
CREATE INDEX "WatchroomMessage_watchroomId_mediaType_tmdbId_createdAt_idx" ON "WatchroomMessage"("watchroomId", "mediaType", "tmdbId", "createdAt");

-- AddForeignKey
ALTER TABLE "Watchroom" ADD CONSTRAINT "Watchroom_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchroomMember" ADD CONSTRAINT "WatchroomMember_watchroomId_fkey" FOREIGN KEY ("watchroomId") REFERENCES "Watchroom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchroomMember" ADD CONSTRAINT "WatchroomMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchroomMessage" ADD CONSTRAINT "WatchroomMessage_watchroomId_fkey" FOREIGN KEY ("watchroomId") REFERENCES "Watchroom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchroomMessage" ADD CONSTRAINT "WatchroomMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
