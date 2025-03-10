import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth"; // adjust if needed

const prisma = new PrismaClient();

// GET /api/discussion?mediaType=movie&tmdbId=106
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mediaType = searchParams.get("mediaType");
  const tmdbId = searchParams.get("tmdbId");
  const pageParam = searchParams.get("page") || "1";
  const pageSizeParam = searchParams.get("pageSize") || "20";

  if (!mediaType || !tmdbId) {
    return NextResponse.json(
      { error: "Missing mediaType or tmdbId" },
      { status: 400 }
    );
  }

  const page = parseInt(pageParam, 10);
  const pageSize = parseInt(pageSizeParam, 10);

  // total messages for this media
  const totalCount = await prisma.discussionMessage.count({
    where: { mediaType, tmdbId },
  });

  // e.g. oldest to newest
  const messages = await prisma.discussionMessage.findMany({
    where: { mediaType, tmdbId },
    orderBy: { createdAt: "asc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: { user: true },
  });

  return NextResponse.json({
    messages,
    totalCount,
    page,
    pageSize,
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { mediaType, tmdbId, content, quotes } = await request.json();

    if (!mediaType || !tmdbId || !content) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // quotes is optional (Json type), can be undefined or an array of quotes
    const newMessage = await prisma.discussionMessage.create({
      data: {
        userId: session.user.id,
        mediaType,
        tmdbId,
        content,
        quotes, // if you're using the JSON field for multiple quotes
      },
      include: { user: true },
    });

    return NextResponse.json(newMessage);
  } catch (error) {
    console.error("Error creating discussion message:", error);
    return NextResponse.json(
      { error: "Failed to create message" },
      { status: 500 }
    );
  }
}
