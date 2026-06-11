// app/api/discussion/route.ts

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// never expose hashedPassword / resetToken through the user relation
const safeUserSelect = {
  id: true,
  username: true,
  email: true,
  image: true,
} as const;

const MAX_CONTENT_LENGTH = 10000;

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

  const page = Math.max(parseInt(pageParam, 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(pageSizeParam, 10) || 20, 1), 100);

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
    include: { user: { select: safeUserSelect } },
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
    const { mediaType, tmdbId, content } = await request.json();

    if (!mediaType || !tmdbId || !content) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (typeof content !== "string" || content.length > MAX_CONTENT_LENGTH) {
      return NextResponse.json(
        { error: "Message is too long" },
        { status: 400 }
      );
    }

    const newMessage = await prisma.discussionMessage.create({
      data: {
        userId: session.user.id,
        mediaType,
        tmdbId,
        content,
      },
      include: { user: { select: safeUserSelect } },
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
