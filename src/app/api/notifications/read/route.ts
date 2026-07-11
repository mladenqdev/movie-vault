// app/api/notifications/read/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// POST: mark notifications read. Body { ids?: string[] } marks those ids;
// with no ids, marks all of the user's notifications read.
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const ids: string[] | undefined = Array.isArray(body?.ids)
      ? body.ids
      : undefined;

    await prisma.notification.updateMany({
      // scope to this user so ids from another account can't be touched
      where: {
        userId: session.user.id,
        ...(ids ? { id: { in: ids } } : {}),
      },
      data: { read: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error marking notifications read:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
