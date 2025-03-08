// src/app/api/reviews/review/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mediaType = searchParams.get("mediaType");
  const tmdbId = searchParams.get("tmdbId");

  if (!mediaType || !tmdbId) {
    return NextResponse.json(
      { error: "Missing mediaType or tmdbId" },
      { status: 400 }
    );
  }

  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  try {
    const review = await prisma.mediaReview.findUnique({
      where: {
        userId_mediaType_tmdbId: {
          userId,
          mediaType,
          tmdbId,
        },
      },
      include: { user: true },
    });
    return NextResponse.json(review);
  } catch (error) {
    console.error("Error fetching my review:", error);
    return NextResponse.json(
      { error: "Failed to fetch review" },
      { status: 500 }
    );
  }
}
