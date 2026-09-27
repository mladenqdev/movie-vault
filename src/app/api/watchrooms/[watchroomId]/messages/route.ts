import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { readJson, textField, InputError, inputErrorResponse } from "@/lib/validation/api";
// app/api/watchrooms/[watchroomId]/messages/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";
import { Prisma } from "@prisma/client";

const userSelect = { id: true, username: true, image: true };
const MESSAGES_PAGE_SIZE = 50;
const MAX_MESSAGE_LENGTH = 2000;

async function getRoomForMember(watchroomId: string, userId: string, db: Prisma.TransactionClient = prisma) {
  const watchroom = await db.watchroom.findUnique({
    where: { id: watchroomId },
    select: {
      creatorId: true,
      currentMediaType: true,
      currentTmdbId: true,
      members: { where: { userId, accepted: true }, select: { id: true } },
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
    const beforeId = searchParams.get("beforeId");
    const after = searchParams.get("after");
    const afterId = searchParams.get("afterId");
    const thread = `${watchroom.currentMediaType ?? "lobby"}:${watchroom.currentTmdbId ?? "lobby"}`;
    if (searchParams.has("thread") && searchParams.get("thread") !== thread) throw new InputError("Room thread changed", 409);
    if ((before && after) || !!before !== !!beforeId || !!after !== !!afterId) throw new InputError("Invalid message cursor");
    const cursor = after ?? before;
    const cursorId = afterId ?? beforeId;
    if (cursor && (!Number.isFinite(Date.parse(cursor)) || cursor.length > 40 || !cursorId || cursorId.length > 100)) throw new InputError("Invalid message cursor");
    const forward = Boolean(after);

    const messages = await prisma.watchroomMessage.findMany({
      where: {
        watchroomId,
        mediaType: watchroom.currentMediaType,
        tmdbId: watchroom.currentTmdbId,
        ...(cursor && cursorId ? { OR: [
          { createdAt: forward ? { gt: new Date(cursor) } : { lt: new Date(cursor) } },
          { createdAt: new Date(cursor), id: forward ? { gt: cursorId } : { lt: cursorId } },
        ] } : {}),
      },
      include: { user: { select: userSelect } },
      orderBy: [{ createdAt: forward ? "asc" : "desc" }, { id: forward ? "asc" : "desc" }],
      take: MESSAGES_PAGE_SIZE + 1,
    });

    return NextResponse.json({
      messages: forward ? messages.slice(0, MESSAGES_PAGE_SIZE) : messages.slice(0, MESSAGES_PAGE_SIZE).reverse(),
      hasMore: messages.length > MESSAGES_PAGE_SIZE,
      thread,
    });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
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

  const userId = session.user.id;
  try {
    const limit = await rateLimit(`watchrooms/[watchroomId]/messages:${userId}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const trimmed = textField(body.content, "Content", MAX_MESSAGE_LENGTH);
    const message = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Watchroom" WHERE "id" = ${watchroomId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "WatchroomMember" WHERE "watchroomId" = ${watchroomId} AND "userId" = ${userId} FOR UPDATE`;
      const { watchroom, error } = await getRoomForMember(watchroomId, userId, tx);
      if (error) throw new InputError(error === 404 ? "Watchroom not found" : "Forbidden", error);
      const thread = `${watchroom.currentMediaType ?? "lobby"}:${watchroom.currentTmdbId ?? "lobby"}`;
      if (body.thread !== undefined && body.thread !== thread) throw new InputError("Room thread changed", 409);
      return tx.watchroomMessage.create({
        data: {
          watchroomId,
          userId,
          mediaType: watchroom.currentMediaType,
          tmdbId: watchroom.currentTmdbId,
          content: trimmed,
        },
        include: { user: { select: userSelect } },
      });
    });

    await broadcastToWatchroom(watchroomId, "message:new", {});

    return NextResponse.json(message);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error posting watchroom message:", error);
    return NextResponse.json(
      { error: "Failed to post message" },
      { status: 500 }
    );
  }
}
