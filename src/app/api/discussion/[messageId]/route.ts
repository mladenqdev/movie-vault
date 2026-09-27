import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// app/api/discussion/[messageId]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

import { publicUserSelect as safeUserSelect } from "@/lib/publicUser";
import { readJson, textField, inputErrorResponse } from "@/lib/validation/api";

const MAX_CONTENT_LENGTH = 10000;

export async function GET(request: Request, context: unknown) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { params } = context as { params: { messageId: string } };
  const { messageId } = await Promise.resolve(params);

  if (!messageId) {
    return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
  }
  try {
    const message = await prisma.discussionMessage.findUnique({
      where: { id: messageId },
      include: { user: { select: safeUserSelect } },
    });
    return NextResponse.json(message);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error fetching single message:", error);
    return NextResponse.json(
      { error: "Failed to fetch message" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, context: unknown) {
  const { params } = context as { params: { messageId: string } };
  const { messageId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`discussion/[messageId]:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const content = textField(body.content, "Content", MAX_CONTENT_LENGTH);

    // check if the message exists
    const existing = await prisma.discussionMessage.findUnique({
      where: { id: messageId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // check ownership
    if (existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // update
    const updated = await prisma.discussionMessage.update({
      where: { id: messageId },
      data: { content, edited: true },
      include: { user: { select: safeUserSelect } },
    });

    return NextResponse.json(updated);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error updating discussion message:", error);
    return NextResponse.json(
      { error: "Failed to update message" },
      { status: 500 }
    );
  }
}
