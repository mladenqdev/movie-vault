// app/api/user/[userId]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// GET: public profile for a user — basic info + their reviews and watchlists.
// never exposes email / hashedPassword / reset tokens.
export async function GET(request: Request, context: unknown) {
  const { params } = context as { params: { userId: string } };
  const { userId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, image: true, createdAt: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [reviews, watchlists] = await Promise.all([
      prisma.mediaReview.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          mediaType: true,
          tmdbId: true,
          title: true,
          createdAt: true,
        },
      }),
      prisma.watchlist.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          _count: { select: { mediaItems: true, upvotes: true } },
        },
      }),
    ]);

    return NextResponse.json({ user, reviews, watchlists });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
