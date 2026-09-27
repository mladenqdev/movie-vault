// app/api/user/search/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// GET: search users by username (for adding watchers to a watchroom).
// exposes only id / username / image — never emails
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim() || "";
  if (query.length > 100) return NextResponse.json({ error: "Query is too long" }, { status: 400 });
  if (query.length < 2) {
    return NextResponse.json({ users: [] });
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        username: { contains: query, mode: "insensitive" },
        NOT: { id: session.user.id },
      },
      select: { id: true, username: true, image: true },
      orderBy: { username: "asc" },
      take: 10,
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Error searching users:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
