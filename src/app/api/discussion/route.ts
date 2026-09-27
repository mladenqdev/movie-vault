import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// app/api/discussion/route.ts

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

import { publicUserSelect as safeUserSelect } from "@/lib/publicUser";
import { readJson, queryInteger, mediaIdentity, textField, inputErrorResponse } from "@/lib/validation/api";

const MAX_CONTENT_LENGTH = 10000;

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
  const { searchParams } = new URL(request.url);
  const { mediaType, tmdbId } = mediaIdentity(searchParams.get("mediaType"), searchParams.get("tmdbId"));
  const page = queryInteger(searchParams.get("page"), "page", 1, 10000);
  const pageSize = queryInteger(searchParams.get("pageSize"), "pageSize", 20, 100);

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
  } catch (error) {
    return inputErrorResponse(error) ?? NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`discussion:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const { mediaType, tmdbId } = mediaIdentity(body.mediaType, body.tmdbId);
    const content = textField(body.content, "Content", MAX_CONTENT_LENGTH);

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
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error creating discussion message:", error);
    return NextResponse.json(
      { error: "Failed to create message" },
      { status: 500 }
    );
  }
}
