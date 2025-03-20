/*
  Warnings:

  - A unique constraint covering the columns `[userId,reviewId]` on the table `Upvote` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Upvote" ADD COLUMN     "reviewId" TEXT,
ALTER COLUMN "watchlistId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Upvote_userId_reviewId_key" ON "Upvote"("userId", "reviewId");

-- AddForeignKey
ALTER TABLE "Upvote" ADD CONSTRAINT "Upvote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "MediaReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
