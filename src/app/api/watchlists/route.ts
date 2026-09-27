import { readJson, queryInteger, queryBoolean, textField, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
// app/api/watchlists/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const allFlag = searchParams.get("all");

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const all = queryBoolean(allFlag, "all");
    const page = queryInteger(searchParams.get("page"), "page", 1, 10000);
    const pageSize = queryInteger(searchParams.get("pageSize"), "pageSize", 12, 50);
    let watchlists;
    if (all) {
      // case 1: return all watchlists from all users.
      // opt-in pagination: ?page present -> paginated object; else legacy array
      const pageParam = searchParams.get("page");
      if (pageParam !== null) {
        const [items, totalCount] = await Promise.all([
          prisma.watchlist.findMany({
            orderBy: { createdAt: "desc" },
            include: { mediaItems: true, upvotes: true },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          prisma.watchlist.count(),
        ]);
        return NextResponse.json({
          watchlists: items,
          totalCount,
          page,
          pageSize,
          hasMore: page * pageSize < totalCount,
        });
      }

      watchlists = await prisma.watchlist.findMany({
        orderBy: {
          createdAt: "desc",
        },
        include: {
          mediaItems: true,
          upvotes: true,
        },
      });
    } else {
      // case 2: return only the watchlists for the current user
      watchlists = await prisma.watchlist.findMany({
        where: { userId: session.user.id },
        include: { mediaItems: true, upvotes: true },
      });
    }

    return NextResponse.json(watchlists);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error fetching watchlists:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`watchlist-create:${session.user.id}`, 20, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(request);
    const title = textField(body.title, "Title", 300);
    const description = body.description == null ? null : textField(body.description, "Description", 5000, 0);
    // create a new watchlist
    const watchlist = await prisma.watchlist.create({
      data: {
        userId: session.user.id,
        title,
        description,
        lastUpdated: new Date(),
      },
    });

    return NextResponse.json(watchlist);
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Error creating watchlist:", error);
    return NextResponse.json(
      { error: "Failed to create watchlist" },
      { status: 500 }
    );
  }
}
