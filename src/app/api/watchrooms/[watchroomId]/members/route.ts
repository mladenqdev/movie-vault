import { readJson, textField, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// app/api/watchrooms/[watchroomId]/members/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";
import { createNotification } from "@/lib/notifications";

const userSelect = { id: true, username: true, image: true };

// POST: creator adds a user to the room
export async function POST(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`watchroom-userId:${session.user.id}`, 20, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const userId = textField(body.userId, "userId", 100);
    const watchroom = await prisma.watchroom.findUnique({
      where: { id: watchroomId },
      select: { creatorId: true, title: true },
    });
    if (!watchroom) {
      return NextResponse.json(
        { error: "Watchroom not found" },
        { status: 404 }
      );
    }
    if (watchroom.creatorId !== session.user.id) {
      return NextResponse.json(
        { error: "Only the room creator can add watchers" },
        { status: 403 }
      );
    }

    const invited = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!invited) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const member = await prisma.watchroomMember.create({
      data: { watchroomId, userId },
      include: { user: { select: userSelect } },
    });

    await broadcastToWatchroom(watchroomId, "member:added", { member });

    // notify the invited user (best-effort — never block the response)
    const host = session.user.username || "Someone";
    await createNotification({
      userId,
      type: "watchroom_invite",
      message: `${host} added you to the watchroom "${watchroom.title}"`,
      link: `/watchrooms/${watchroomId}`,
    }).catch((err) => console.error("Notification create failed:", err));

    return NextResponse.json(member);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    // unique constraint = already a member
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "User is already in this room" },
        { status: 409 }
      );
    }
    console.error("Error adding watchroom member:", error);
    return NextResponse.json(
      { error: "Failed to add member" },
      { status: 500 }
    );
  }
}
