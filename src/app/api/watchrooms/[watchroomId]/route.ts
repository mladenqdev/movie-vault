// app/api/watchrooms/[watchroomId]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { broadcastToWatchroom } from "@/lib/watchroomBroadcast";

const userSelect = { id: true, username: true, image: true };
const TMDB_API_KEY = process.env.TMDB_API_KEY;

const MESSAGES_PAGE_SIZE = 50;

// GET: room detail + members + the current chat thread (one request on entry)
export async function GET(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const watchroom = await prisma.watchroom.findUnique({
      where: { id: watchroomId },
      include: {
        creator: { select: userSelect },
        members: { include: { user: { select: userSelect } } },
      },
    });

    if (!watchroom) {
      return NextResponse.json(
        { error: "Watchroom not found" },
        { status: 404 }
      );
    }

    const isMember = watchroom.members.some(
      (m) => m.userId === session.user.id
    );
    if (!isMember && watchroom.creatorId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // chat thread of the currently playing media (or the lobby thread) —
    // per-movie persistence: replaying a movie restores its old chat
    const thread = await prisma.watchroomMessage.findMany({
      where: {
        watchroomId,
        mediaType: watchroom.currentMediaType,
        tmdbId: watchroom.currentTmdbId,
      },
      include: { user: { select: userSelect } },
      orderBy: { createdAt: "desc" },
      take: MESSAGES_PAGE_SIZE,
    });

    return NextResponse.json({ ...watchroom, messages: thread.reverse() });
  } catch (error) {
    console.error("Error fetching watchroom:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * Resolve the imdb id needed by the vidsrc player: cheap local cache first,
 * TMDB external_ids as fallback (never OMDB — that quota is scarce).
 */
async function resolveImdbId(
  tmdbId: string,
  mediaType: string
): Promise<string | null> {
  const cached = await prisma.cachedEnrichedMedia.findUnique({
    where: { tmdbId_mediaType: { tmdbId, mediaType } },
    select: { imdbId: true },
  });
  if (cached?.imdbId) return cached.imdbId;

  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${mediaType}/${tmdbId}/external_ids?api_key=${TMDB_API_KEY}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.imdb_id || null;
  } catch (error) {
    console.error("Error resolving imdb id:", error);
    return null;
  }
}

// PATCH: creator sets (or clears) the currently playing media for everyone
export async function PATCH(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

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
    if (watchroom.creatorId !== session.user.id) {
      return NextResponse.json(
        { error: "Only the room creator can change the movie" },
        { status: 403 }
      );
    }

    const toEpisode = (v: unknown) => {
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 ? n : null;
    };

    let currentMedia;
    if (body.clear) {
      currentMedia = {
        currentTmdbId: null,
        currentMediaType: null,
        currentImdbId: null,
        currentTitle: null,
        currentPosterPath: null,
        currentSeason: null,
        currentEpisode: null,
      };
    } else if (body.episodeOnly) {
      // host changed the season/episode of the show already playing —
      // keep the media (and its chat thread), just move the pointer
      const current = await prisma.watchroom.findUnique({
        where: { id: watchroomId },
        select: {
          currentTmdbId: true,
          currentMediaType: true,
          currentImdbId: true,
          currentTitle: true,
          currentPosterPath: true,
        },
      });
      if (!current?.currentTmdbId) {
        return NextResponse.json(
          { error: "Nothing is playing" },
          { status: 400 }
        );
      }
      currentMedia = {
        ...current,
        currentSeason: toEpisode(body.season),
        currentEpisode: toEpisode(body.episode),
      };
    } else {
      const { tmdbId, mediaType, title, posterPath } = body;
      if (!tmdbId || !mediaType || !title) {
        return NextResponse.json(
          { error: "tmdbId, mediaType and title are required" },
          { status: 400 }
        );
      }
      const isTv = mediaType !== "movie";
      currentMedia = {
        currentTmdbId: String(tmdbId),
        currentMediaType: mediaType,
        currentImdbId: await resolveImdbId(String(tmdbId), mediaType),
        currentTitle: title,
        currentPosterPath: posterPath || null,
        // TV starts at S1E1 unless the client specifies otherwise
        currentSeason: isTv ? toEpisode(body.season) || 1 : null,
        currentEpisode: isTv ? toEpisode(body.episode) || 1 : null,
      };
    }

    const updated = await prisma.watchroom.update({
      where: { id: watchroomId },
      data: currentMedia,
    });

    // the restored chat thread for the new media, so members switching along
    // don't need a follow-up request
    const thread = await prisma.watchroomMessage.findMany({
      where: {
        watchroomId,
        mediaType: updated.currentMediaType,
        tmdbId: updated.currentTmdbId,
      },
      include: { user: { select: userSelect } },
      orderBy: { createdAt: "desc" },
      take: MESSAGES_PAGE_SIZE,
    });
    const messages = thread.reverse();

    await broadcastToWatchroom(watchroomId, "room:update", {
      current: currentMedia,
      messages,
    });

    return NextResponse.json({ ...updated, messages });
  } catch (error) {
    console.error("Error updating watchroom:", error);
    return NextResponse.json(
      { error: "Failed to update watchroom" },
      { status: 500 }
    );
  }
}

// DELETE: creator deletes the room (cascades to members and messages)
export async function DELETE(request: Request, context: unknown) {
  const { params } = context as { params: { watchroomId: string } };
  const { watchroomId } = await Promise.resolve(params);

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
    if (watchroom.creatorId !== session.user.id) {
      return NextResponse.json(
        { error: "Only the room creator can delete the room" },
        { status: 403 }
      );
    }

    await prisma.watchroom.delete({ where: { id: watchroomId } });

    await broadcastToWatchroom(watchroomId, "room:deleted", {});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting watchroom:", error);
    return NextResponse.json(
      { error: "Failed to delete watchroom" },
      { status: 500 }
    );
  }
}
