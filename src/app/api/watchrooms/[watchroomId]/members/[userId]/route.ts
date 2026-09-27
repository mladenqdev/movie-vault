// app/api/watchrooms/[watchroomId]/members/[userId]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";

const userSelect = { id: true, username: true, image: true };

// PATCH: a member accepts their invite (self only)
export async function PATCH(request: Request, context: unknown) {
  const { params } = context as {
    params: { watchroomId: string; userId: string };
  };
  const { watchroomId, userId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const updated = await prisma.watchroomMember.update({
      where: { watchroomId_userId: { watchroomId, userId } },
      data: { accepted: true },
      include: { user: { select: userSelect } },
    });

    await broadcastToWatchroom(watchroomId, "member:added", { member: updated });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2025") return NextResponse.json({ error: "Membership not found" }, { status: 404 });
    console.error("Error accepting watchroom invite:", error);
    return NextResponse.json(
      { error: "Failed to accept invite" },
      { status: 500 }
    );
  }
}

// DELETE: creator removes a watcher, or a member leaves the room themselves
export async function DELETE(request: Request, context: unknown) {
  const { params } = context as {
    params: { watchroomId: string; userId: string };
  };
  const { watchroomId, userId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const watchroom = await prisma.watchroom.findUnique({
      where: { id: watchroomId },
      select: { creatorId: true },
    });
    if (!watchroom) {
      return NextResponse.json(
        { error: "Watchroom not found" },
        { status: 404 }
      );
    }

    const isCreator = watchroom.creatorId === session.user.id;
    const isSelf = userId === session.user.id;
    if (!isCreator && !isSelf) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (userId === watchroom.creatorId) {
      return NextResponse.json(
        { error: "The creator cannot leave their own room" },
        { status: 400 }
      );
    }

    await prisma.watchroomMember.delete({
      where: { watchroomId_userId: { watchroomId, userId } },
    });

    await broadcastToWatchroom(watchroomId, "member:removed", { userId });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2025") return NextResponse.json({ error: "Membership not found" }, { status: 404 });
    console.error("Error removing watchroom member:", error);
    return NextResponse.json(
      { error: "Failed to remove member" },
      { status: 500 }
    );
  }
}
