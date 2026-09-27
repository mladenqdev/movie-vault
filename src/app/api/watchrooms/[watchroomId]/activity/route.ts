import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { InputError, inputErrorResponse, readJson } from "@/lib/validation/api";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";

export async function POST(request: Request, context: unknown) {
  const { watchroomId } = await (context as { params: Promise<{ watchroomId: string }> }).params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const limit = await rateLimit(`watchroom-activity:${session.user.id}`, 60, 60000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request, 1024);
    if (Object.keys(body).some(key => key !== "typing") || (body.typing !== undefined && typeof body.typing !== "boolean")) {
      throw new InputError("Expected an optional typing boolean");
    }
    const member = await prisma.watchroomMember.findUnique({
      where: { watchroomId_userId: { watchroomId, userId: session.user.id } },
      select: { accepted: true, lastSeenAt: true },
    });
    if (!member?.accepted) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const now = new Date();
    // Recheck membership in the write so concurrent removal cannot recreate it.
    const result = await prisma.watchroomMember.updateMany({
      where: { watchroomId, userId: session.user.id, accepted: true },
      data: { lastSeenAt: now, ...(body.typing !== undefined ? { typingUntil: body.typing ? new Date(now.getTime() + 4000) : null } : {}) },
    });
    if (!result.count) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (body.typing !== undefined || !member.lastSeenAt || now.getTime() - member.lastSeenAt.getTime() > 45000) {
      await broadcastToWatchroom(watchroomId, "member:activity", {});
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    return inputErrorResponse(error) ?? NextResponse.json({ error: "Activity unavailable" }, { status: 500 });
  }
}
