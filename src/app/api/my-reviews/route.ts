import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // find all reviews by this user
    const userId = session.user.id;
    const reviews = await prisma.mediaReview.findMany({
      where: { userId },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });

    // add rating
    const reviewsWithRatings = await Promise.all(
      reviews.map(
        async (review: {
          userId: string;
          mediaType: string;
          tmdbId: string;
        }) => {
          const ratingRecord = await prisma.mediaRating.findUnique({
            where: {
              userId_mediaType_tmdbId: {
                userId: review.userId,
                mediaType: review.mediaType,
                tmdbId: review.tmdbId,
              },
            },
          });
          return {
            ...review,
            rating: ratingRecord?.rating ?? null,
          };
        }
      )
    );

    return NextResponse.json(reviewsWithRatings);
  } catch (error) {
    console.error("Error fetching user reviews:", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
