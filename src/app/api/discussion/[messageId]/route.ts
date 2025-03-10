// app/api/discussion/[messageId]/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const prisma = new PrismaClient();

export async function GET(request: Request, context: unknown) {
  const { params } = context as { params: { messageId: string } };
  const { messageId } = await Promise.resolve(params);

  if (!messageId) {
    return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
  }
  try {
    const message = await prisma.discussionMessage.findUnique({
      where: { id: messageId },
      include: { user: true },
    });
    return NextResponse.json(message);
  } catch (error) {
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
    const { content } = await request.json();
    if (!content) {
      return NextResponse.json({ error: "Missing content" }, { status: 400 });
    }

    // 1) Check if the message exists
    const existing = await prisma.discussionMessage.findUnique({
      where: { id: messageId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // 2) Check ownership
    if (existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // 3) Update
    const updated = await prisma.discussionMessage.update({
      where: { id: messageId },
      data: { content, edited: true },
      include: { user: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating discussion message:", error);
    return NextResponse.json(
      { error: "Failed to update message" },
      { status: 500 }
    );
  }
}
