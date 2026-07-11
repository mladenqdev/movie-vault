// app/api/watchrooms/[watchroomId]/messages/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";

const userSelect = { id: true, username: true, image: true };
const MESSAGES_PAGE_SIZE = 50;
const MAX_MESSAGE_LENGTH = 2000;

async function getRoomForMember(watchroomId: string, userId: string) {
  const watchroom = await prisma.watchroom.findUnique({
    where: { id: watchroomId },
    select: {
      creatorId: true,
      currentMediaType: true,
      currentTmdbId: true,
      members: { where: { userId }, select: { id: true } },
    },
  });
  if (!watchroom) return { error: 404 as const };
  if (watchroom.members.length === 0 && watchroom.creatorId !== userId) {
    return { error: 403 as const };
  }
  return { watchroom };
}

// GET: older messages of the room's current chat thread (?before=<ISO date>)
export async function GET(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { watchroom, error } = await getRoomForMember(
      watchroomId,
      session.user.id
    );
    if (error === 404) {
      return NextResponse.json(
        { error: "Watchroom not found" },
        { status: 404 }
      );
    }
    if (error === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const before = searchParams.get("before");

    const messages = await prisma.watchroomMessage.findMany({
      where: {
        watchroomId,
        mediaType: watchroom.currentMediaType,
        tmdbId: watchroom.currentTmdbId,
        ...(before ? { createdAt: { lt: new Date(before) } } : {}),
      },
      include: { user: { select: userSelect } },
      orderBy: { createdAt: "desc" },
      take: MESSAGES_PAGE_SIZE,
    });

    return NextResponse.json({
      messages: messages.reverse(),
      hasMore: messages.length === MESSAGES_PAGE_SIZE,
    });
  } catch (error) {
    console.error("Error fetching watchroom messages:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// POST: send a chat message into the room's current thread.
// the server stamps the thread (current movie) so the chat history of a
// movie is restored whenever the creator plays it again
export async function POST(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { content } = await request.json();
  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!trimmed) {
    return NextResponse.json(
      { error: "Message content is required" },
      { status: 400 }
    );
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "Message is too long" }, { status: 400 });
  }

  try {
    const { watchroom, error } = await getRoomForMember(
      watchroomId,
      session.user.id
    );
    if (error === 404) {
      return NextResponse.json(
        { error: "Watchroom not found" },
        { status: 404 }
      );
    }
    if (error === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const message = await prisma.watchroomMessage.create({
      data: {
        watchroomId,
        userId: session.user.id,
        mediaType: watchroom.currentMediaType,
        tmdbId: watchroom.currentTmdbId,
        content: trimmed,
      },
      include: { user: { select: userSelect } },
    });

    // full payload in the broadcast — receiving clients never fetch anything
    await broadcastToWatchroom(watchroomId, "message:new", { message });

    return NextResponse.json(message);
  } catch (error) {
    console.error("Error posting watchroom message:", error);
    return NextResponse.json(
      { error: "Failed to post message" },
      { status: 500 }
    );
  }
}
