// app/api/watchrooms/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

const userSelect = { id: true, username: true, image: true };

// GET: all watchrooms the current user belongs to (created or joined)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const watchrooms = await prisma.watchroom.findMany({
      where: {
        OR: [
          { creatorId: session.user.id },
          { members: { some: { userId: session.user.id } } },
        ],
      },
      include: {
        creator: { select: userSelect },
        members: { include: { user: { select: userSelect } } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(watchrooms);
  } catch (error) {
    console.error("Error fetching watchrooms:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// POST: create a new watchroom (creator is automatically a member)
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { title } = await request.json();
  if (!title?.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  try {
    const watchroom = await prisma.watchroom.create({
      data: {
        creatorId: session.user.id,
        title: title.trim(),
        members: { create: { userId: session.user.id, accepted: true } },
      },
      include: {
        creator: { select: userSelect },
        members: { include: { user: { select: userSelect } } },
      },
    });

    return NextResponse.json(watchroom);
  } catch (error) {
    console.error("Error creating watchroom:", error);
    return NextResponse.json(
      { error: "Failed to create watchroom" },
      { status: 500 }
    );
  }
}
