"use client";

// core
import { useEffect, useState, useRef, useMemo, FormEvent } from "react";
import useSWR from "swr";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useDebounce } from "use-debounce";

// types
import {
  WatchroomDetail,
  WatchroomMember,
  WatchroomMessage,
  WatchroomCurrentMedia,
  WatchroomUser,
} from "@/types/Watchroom";
import { MediaDetail } from "@/types/MediaDetail";

// contexts
import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

// lib
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { formatDate } from "@/lib/helpers/formatting";

// components
import BaseModal from "@/app/components/BaseModal";
import VidsrcPlayer from "@/app/components/VidsrcPlayer";
import Loader from "@/app/components/icons/Loader";
import SearchIcon from "@/app/components/icons/SearchIcon";
import ChevronDownIcon from "@/app/components/icons/ChevronDownIcon";

const MESSAGES_PAGE_SIZE = 50;

const WatchroomPage = () => {
  const { user } = useUser();
  const { showNotification } = useNotification();
  const { watchroomId } = useParams() as { watchroomId: string };
  const router = useRouter();

  // room data (single request: room + members + current chat thread)
  const {
    data: room,
    error: roomError,
    isLoading: loadingRoom,
    mutate: mutateRoom,
  } = useSWR<WatchroomDetail>(
    watchroomId ? `/api/watchrooms/${watchroomId}` : null
  );

  const isCreator = room?.creatorId === user?.id;

  // chat state (seeded from the room payload, then fed by realtime)
  const [messages, setMessages] = useState<WatchroomMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [postingMessage, setPostingMessage] = useState(false);

  // presence
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());

  // typing indicator
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const typingTimeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );
  const lastTypingSentRef = useRef(0);

  // creator: movie search
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm, 400);
  const [settingMediaId, setSettingMediaId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // creator: add watchers modal
  const [showAddWatchers, setShowAddWatchers] = useState(false);

  // header (title / watchers / search) tucks away while a movie plays
  const [headerCollapsed, setHeaderCollapsed] = useState(false);

  useEffect(() => {
    setHeaderCollapsed(Boolean(room?.currentTmdbId));
  }, [room?.currentTmdbId]);

  const chatContainerRef = useRef<HTMLDivElement | null>(null);

  // seasons for the TV show currently playing (creator only — drives the
  // season/episode selector). members just follow the room's season/episode.
  const { data: tvDetail } = useSWR<MediaDetail>(
    isCreator && room?.currentMediaType === "tv" && room?.currentTmdbId
      ? `/api/media/tv/${room.currentTmdbId}`
      : null
  );
  const tvSeasons = useMemo(
    () =>
      (tvDetail?.seasons || [])
        .filter((s) => s.season_number >= 1 && s.episode_count > 0)
        .sort((a, b) => a.season_number - b.season_number),
    [tvDetail]
  );

  const { data: searchData, isLoading: loadingSearch } = useSWR<{
    results: MediaDetail[];
  }>(
    isCreator && debouncedSearchTerm.trim().length >= 2
      ? `/api/tmdb/search?query=${encodeURIComponent(debouncedSearchTerm)}`
      : null
  );
  const searchResults = searchData?.results ?? [];

  // seed chat once from the initial room payload
  useEffect(() => {
    if (room && messages === null) {
      setMessages(room.messages);
      setHasMore(room.messages.length === MESSAGES_PAGE_SIZE);
    }
  }, [room, messages]);

  // scroll chat to the bottom whenever a message arrives
  useEffect(() => {
    const el = chatContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages?.length]);

  // hide the movie search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setSearchTerm("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  /**
   * one realtime channel per room: presence (online indicators) + broadcast
   * events pushed by the API routes. everything arrives with a full payload,
   * so no event ever triggers a follow-up request
   */
  useEffect(() => {
    if (!watchroomId || !user?.id) return;

    const channel = supabase.channel(`watchroom:${watchroomId}`, {
      config: {
        // newer Realtime servers keep presence off unless the join opts in
        presence: { key: user.id, enabled: true },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        setOnlineUserIds(new Set(Object.keys(channel.presenceState())));
      })
      .on("broadcast", { event: "message:new" }, ({ payload }) => {
        const message = payload.message as WatchroomMessage;
        setMessages((prev) => {
          if (!prev) return prev;
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
      })
      .on("broadcast", { event: "room:update" }, ({ payload }) => {
        const current = payload.current as WatchroomCurrentMedia;
        const thread = payload.messages as WatchroomMessage[];
        mutateRoom(
          (prev) => (prev ? { ...prev, ...current } : prev),
          { revalidate: false }
        );
        setMessages(thread);
        setHasMore(thread.length === MESSAGES_PAGE_SIZE);
      })
      .on("broadcast", { event: "member:added" }, ({ payload }) => {
        const member = payload.member as WatchroomMember;
        // upsert: fired both on invite and on accept, so replace if present
        mutateRoom(
          (prev) => {
            if (!prev) return prev;
            const exists = prev.members.some(
              (m) => m.userId === member.userId
            );
            return {
              ...prev,
              members: exists
                ? prev.members.map((m) =>
                    m.userId === member.userId ? member : m
                  )
                : [...prev.members, member],
            };
          },
          { revalidate: false }
        );
      })
      .on("broadcast", { event: "member:removed" }, ({ payload }) => {
        const removedUserId = payload.userId as string;
        if (removedUserId === user.id) {
          router.push("/watchrooms");
          return;
        }
        mutateRoom(
          (prev) =>
            prev
              ? {
                  ...prev,
                  members: prev.members.filter(
                    (m) => m.userId !== removedUserId
                  ),
                }
              : prev,
          { revalidate: false }
        );
      })
      .on("broadcast", { event: "room:deleted" }, () => {
        router.push("/watchrooms");
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const { userId: typerId, name } = payload as {
          userId: string;
          name: string;
        };
        if (typerId === user.id) return;
        setTypingUsers((prev) => ({ ...prev, [typerId]: name }));
        clearTimeout(typingTimeoutsRef.current[typerId]);
        typingTimeoutsRef.current[typerId] = setTimeout(() => {
          setTypingUsers((prev) => {
            const copy = { ...prev };
            delete copy[typerId];
            return copy;
          });
        }, 3000);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          channelRef.current = channel;
          channel.track({ username: user.username, image: user.image });
        }
      });

    const timeouts = typingTimeoutsRef.current;
    return () => {
      Object.values(timeouts).forEach(clearTimeout);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchroomId, user?.id]);

  // broadcast a throttled "typing" ping to the room
  const sendTyping = () => {
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: user?.id, name: user?.username || "Someone" },
    });
  };

  // creator picks a movie from the dropdown -> plays for everyone
  const handleSelectMedia = async (item: MediaDetail) => {
    // enriched search results carry the real TMDB id in `tmdbId`; for cached
    // items `id` is the CachedEnrichedMedia row uuid, not the TMDB id
    const tmdbId = String(item.tmdbId || item.id);
    setSettingMediaId(tmdbId);
    try {
      const res = await fetch(`/api/watchrooms/${watchroomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId,
          mediaType: item.media_type,
          title: item.title || item.name || item.original_title || "Untitled",
          posterPath: item.poster_path
            ? `https://image.tmdb.org/t/p/w300${item.poster_path}`
            : null,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to start the movie");
      }
      const updated = await res.json();
      mutateRoom((prev) => (prev ? { ...prev, ...updated } : prev), {
        revalidate: false,
      });
      setMessages(updated.messages);
      setHasMore(updated.messages.length === MESSAGES_PAGE_SIZE);
      setSearchTerm("");
    } catch (error) {
      showNotification({
        message:
          error instanceof Error ? error.message : "Failed to start the movie",
        type: "error",
      });
    } finally {
      setSettingMediaId(null);
    }
  };

  // creator stops the movie for everyone (chat switches to the lobby thread)
  const handleStopWatching = async () => {
    try {
      const res = await fetch(`/api/watchrooms/${watchroomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear: true }),
      });
      if (!res.ok) throw new Error("Failed to stop the movie");
      const updated = await res.json();
      mutateRoom((prev) => (prev ? { ...prev, ...updated } : prev), {
        revalidate: false,
      });
      setMessages(updated.messages);
      setHasMore(updated.messages.length === MESSAGES_PAGE_SIZE);
    } catch (error) {
      console.error("Error stopping the movie:", error);
      showNotification({ message: "Failed to stop the movie", type: "error" });
    }
  };

  // creator moves the room to a different season/episode of the same show;
  // the broadcast switches every member's player to it
  const handleChangeEpisode = async (season: number, episode: number) => {
    try {
      const res = await fetch(`/api/watchrooms/${watchroomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ episodeOnly: true, season, episode }),
      });
      if (!res.ok) throw new Error("Failed to change episode");
      const updated = await res.json();
      mutateRoom((prev) => (prev ? { ...prev, ...updated } : prev), {
        revalidate: false,
      });
    } catch (error) {
      console.error("Error changing episode:", error);
      showNotification({ message: "Failed to change episode", type: "error" });
    }
  };

  // invited member accepts and joins the room
  const handleAcceptInvite = async () => {
    try {
      const res = await fetch(
        `/api/watchrooms/${watchroomId}/members/${user?.id}`,
        { method: "PATCH" }
      );
      if (!res.ok) throw new Error("Failed to join");
      mutateRoom(
        (prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.map((m) =>
                  m.userId === user?.id ? { ...m, accepted: true } : m
                ),
              }
            : prev,
        { revalidate: false }
      );
    } catch (error) {
      console.error("Error joining room:", error);
      showNotification({ message: "Failed to join the room", type: "error" });
    }
  };

  // invited member declines — leaves the room
  const handleDeclineInvite = async () => {
    try {
      const res = await fetch(
        `/api/watchrooms/${watchroomId}/members/${user?.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to decline");
      router.push("/watchrooms");
    } catch (error) {
      console.error("Error declining invite:", error);
      showNotification({ message: "Failed to decline", type: "error" });
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content) return;
    setPostingMessage(true);
    try {
      const res = await fetch(`/api/watchrooms/${watchroomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error("Failed to post message");
      const message: WatchroomMessage = await res.json();
      // the broadcast echoes this back — dedup by id keeps it single
      setMessages((prev) => {
        if (!prev) return [message];
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
      setNewMessage("");
    } catch (error) {
      console.error("Error posting message:", error);
      showNotification({ message: "Failed to send message", type: "error" });
    } finally {
      setPostingMessage(false);
    }
  };

  const handleLoadOlder = async () => {
    if (!messages?.length) return;
    setLoadingOlder(true);
    try {
      const before = encodeURIComponent(messages[0].createdAt);
      const res = await fetch(
        `/api/watchrooms/${watchroomId}/messages?before=${before}`
      );
      if (!res.ok) throw new Error("Failed to load older messages");
      const data = await res.json();
      setMessages((prev) => [...data.messages, ...(prev ?? [])]);
      setHasMore(data.hasMore);
    } catch (error) {
      console.error("Error loading older messages:", error);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    try {
      const res = await fetch(
        `/api/watchrooms/${watchroomId}/members/${userId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove watcher");
      mutateRoom(
        (prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.filter((m) => m.userId !== userId),
              }
            : prev,
        { revalidate: false }
      );
    } catch (error) {
      console.error("Error removing watcher:", error);
      showNotification({ message: "Failed to remove watcher", type: "error" });
    }
  };

  if (loadingRoom || (!room && !roomError)) {
    return (
      <div className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (roomError || !room) {
    return (
      <div className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white flex items-center justify-center">
        <p>Watchroom not found, or you are not a watcher in it.</p>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundImage: "url('/images/search-cover.jpg')",
      }}
      className="min-h-[calc(100vh-71.5px)] text-white pb-8 pt-0 bg-cover bg-center relative"
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="text-white max-w-[1044px] mx-auto px-[10px] py-6 z-[9] relative">
        {/* header: title + hosted-by on the left, watchers on the right */}
        {!headerCollapsed ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-2">
            <div>
              <h1 className="text-2xl font-semibold">{room.title}</h1>
              <p className="text-sm text-gray-300">
                Hosted by{" "}
                {isCreator ? "you" : room.creator?.username || "Unknown"}
              </p>
            </div>

            {/* members with online indicators */}
            <div className="flex items-center flex-wrap gap-3">
              {room.members.map((member) => (
                <MemberAvatar
                  key={member.userId}
                  user={member.user}
                  online={onlineUserIds.has(member.userId)}
                  isCreator={member.userId === room.creatorId}
                  canRemove={isCreator && member.userId !== room.creatorId}
                  onRemove={() => handleRemoveMember(member.userId)}
                />
              ))}
              {isCreator && (
                <button
                  onClick={() => setShowAddWatchers(true)}
                  className="
                    bg-gray-200
                    text-black
                    rounded-full
                    px-3
                    py-1.5
                    hover:bg-[#444]
                    hover:text-white
                    transition-colors
                    duration-300
                    ease-in-out
                    text-sm
                  "
                >
                  + Add Watchers
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* centered collapse toggle */}
        <div className="flex justify-center mb-4">
          <button
            onClick={() => setHeaderCollapsed((prev) => !prev)}
            aria-expanded={!headerCollapsed}
            className="
              flex
              items-center
              gap-2
              rounded-full
              border
              border-gray-600
              bg-gray-800/60
              px-4
              py-1.5
              text-sm
              text-gray-300
              hover:text-white
              hover:border-gray-400
              transition-colors
              duration-300
              ease-in-out
            "
          >
            <span>Room info</span>
            <ChevronDownIcon
              width={14}
              height={14}
              className={`transition-transform duration-300 ${
                headerCollapsed ? "" : "rotate-180"
              }`}
            />
          </button>
        </div>

        {/* pending-invite banner (member added but hasn't joined yet) */}
        {!isCreator &&
          room.members.some(
            (m) => m.userId === user?.id && !m.accepted
          ) && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-gray-600 bg-gray-800/70 p-4">
              <p className="text-sm text-gray-200">
                <span className="font-semibold">
                  {room.creator?.username || "The host"}
                </span>{" "}
                invited you to this watchroom.
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleAcceptInvite}
                  className="bg-gray-200 text-black rounded-full px-4 py-1.5 text-sm hover:bg-[#444] hover:text-white transition-colors"
                >
                  Join room
                </button>
                <button
                  onClick={handleDeclineInvite}
                  className="text-sm text-gray-300 hover:text-white hover:underline"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

        {/* creator: movie search */}
        {isCreator && !headerCollapsed && (
          <div className="relative mb-6">
            <div className="absolute left-3 top-1/2 -translate-y-1/2">
              {loadingSearch ? (
                <Loader />
              ) : (
                <SearchIcon className="w-5 h-5 text-gray-400" />
              )}
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 p-2 bg-gray-700 text-white rounded-full border border-gray-600 focus:outline-none"
              placeholder="Search a movie or a tv show to watch together..."
            />
            {/* search results dropdown */}
            {searchTerm && searchResults.length > 0 && (
              <div
                ref={dropdownRef}
                className="absolute z-50 left-0 right-0 mt-1 bg-gray-800 border border-gray-600 rounded shadow-lg max-h-60 overflow-auto"
              >
                {searchResults.map((res) => {
                  const displayTitle =
                    res.title || res.name || res.original_title || "Untitled";
                  const displayYear =
                    res.release_date?.slice(0, 4) ||
                    res.first_air_date?.slice(0, 4) ||
                    "";
                  const posterUrl = res.poster_path
                    ? `https://image.tmdb.org/t/p/w92${res.poster_path}`
                    : "/images/no-poster.png";
                  return (
                    <div
                      key={res.id}
                      className="flex items-center px-4 py-2 hover:bg-gray-700 cursor-pointer"
                      onClick={() => handleSelectMedia(res)}
                    >
                      <div className="relative w-[30px] h-[45px] flex-shrink-0">
                        <Image
                          src={posterUrl}
                          alt={displayTitle}
                          fill
                          className="object-cover rounded"
                        />
                      </div>
                      <div className="flex flex-col ml-3 flex-1">
                        <span>{displayTitle}</span>
                        {displayYear && (
                          <span className="text-sm text-gray-400">
                            ({displayYear})
                          </span>
                        )}
                      </div>
                      {settingMediaId === String(res.tmdbId || res.id) && (
                        <Loader />
                      )}
                      <button className="text-xl text-blue-400 hover:text-blue-200 ml-4 relative bottom-[2px]">
                        ▶
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* player section */}
        {room.currentTmdbId ? (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-semibold truncate">
                ▶ {room.currentTitle}
              </h2>
              {isCreator && (
                <button
                  onClick={handleStopWatching}
                  className="text-sm text-gray-300 hover:text-white hover:underline whitespace-nowrap ml-4"
                >
                  Stop watching
                </button>
              )}
            </div>
            {/* season / episode selector (creator only, for TV) */}
            {isCreator &&
              room.currentMediaType === "tv" &&
              tvSeasons.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <label className="text-sm text-gray-200">
                    Season{" "}
                    <select
                      value={room.currentSeason ?? 1}
                      onChange={(e) =>
                        handleChangeEpisode(Number(e.target.value), 1)
                      }
                      className="bg-gray-700 text-white rounded px-2 py-1 focus:outline-none"
                    >
                      {tvSeasons.map((s) => (
                        <option key={s.season_number} value={s.season_number}>
                          {s.name || `Season ${s.season_number}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm text-gray-200">
                    Episode{" "}
                    <select
                      value={room.currentEpisode ?? 1}
                      onChange={(e) =>
                        handleChangeEpisode(
                          room.currentSeason ?? 1,
                          Number(e.target.value)
                        )
                      }
                      className="bg-gray-700 text-white rounded px-2 py-1 focus:outline-none"
                    >
                      {Array.from(
                        {
                          length:
                            tvSeasons.find(
                              (s) => s.season_number === (room.currentSeason ?? 1)
                            )?.episode_count ?? 0,
                        },
                        (_, i) => i + 1
                      ).map((ep) => (
                        <option key={ep} value={ep}>
                          Episode {ep}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

            {room.currentImdbId ? (
              <div className="w-full aspect-video bg-black rounded overflow-hidden">
                <VidsrcPlayer
                  mediaType={room.currentMediaType || "movie"}
                  imdbId={room.currentImdbId}
                  season={room.currentSeason ?? undefined}
                  episode={room.currentEpisode ?? undefined}
                />
              </div>
            ) : (
              <div className="w-full aspect-video bg-black rounded flex items-center justify-center">
                <p className="text-gray-400 px-4 text-center">
                  No stream available for this title.
                </p>
              </div>
            )}
            <p className="text-xs text-gray-400 mt-2">
              {room.currentMediaType === "tv" && room.currentSeason
                ? `Season ${room.currentSeason}, Episode ${room.currentEpisode} — everyone sees the same episode. Press play and use the chat to sync up.`
                : "Everyone sees the same title — press play in the player and use the chat to sync up."}
            </p>
          </div>
        ) : !isCreator ? (
          <div className="mb-6 w-full py-10 bg-[rgba(68,68,68,0.5)] rounded flex items-center justify-center">
            <p className="text-gray-300 px-4 text-center">
              Nothing playing yet — the host picks the next title.
            </p>
          </div>
        ) : null}

        {/* chat */}
        <div className="bg-[rgba(30,30,30,0.85)] rounded p-3">
          <h3 className="text-sm text-gray-400 mb-2">
            {room.currentTitle
              ? `Chat — ${room.currentTitle}`
              : "Chat — lobby"}
          </h3>

          <div
            ref={chatContainerRef}
            className="h-[320px] overflow-y-auto space-y-2 pr-1"
          >
            {hasMore && (
              <div className="flex justify-center">
                <button
                  onClick={handleLoadOlder}
                  disabled={loadingOlder}
                  className="text-xs text-gray-400 hover:text-gray-200 py-1"
                >
                  {loadingOlder ? <Loader /> : "Load older messages"}
                </button>
              </div>
            )}
            {!messages?.length ? (
              <p className="text-gray-400 text-sm py-4 text-center">
                No messages yet. Say hi!
              </p>
            ) : (
              messages.map((msg) => (
                <ChatMessageRow
                  key={msg.id}
                  message={msg}
                  isOwn={msg.userId === user?.id}
                />
              ))
            )}
          </div>

          {/* typing indicator */}
          <div className="h-4 mt-1 px-1">
            {Object.keys(typingUsers).length > 0 && (
              <p className="text-xs text-gray-400 italic">
                {(() => {
                  const names = Object.values(typingUsers);
                  if (names.length === 1) return `${names[0]} is typing…`;
                  if (names.length === 2)
                    return `${names[0]} and ${names[1]} are typing…`;
                  return "Several people are typing…";
                })()}
              </p>
            )}
          </div>

          {/* message input */}
          <form onSubmit={handleSendMessage} className="flex gap-2 mt-1">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => {
                setNewMessage(e.target.value);
                sendTyping();
              }}
              maxLength={2000}
              className="flex-1 p-2 bg-gray-700 text-white rounded-full border border-gray-600 focus:outline-none px-4"
              placeholder="Write a message..."
            />
            <button
              type="submit"
              disabled={postingMessage || !newMessage.trim()}
              className="
                bg-gray-200
                text-black
                rounded-full
                px-4
                py-1.5
                hover:bg-[#444]
                hover:text-white
                transition-colors
                duration-300
                ease-in-out
                disabled:opacity-50
                disabled:cursor-not-allowed
                disabled:hover:bg-gray-200
                disabled:hover:text-black
                min-w-[70px]
                flex
                justify-center
                items-center
              "
            >
              {postingMessage ? <Loader /> : "Send"}
            </button>
          </form>
        </div>
      </div>

      {/* add watchers modal */}
      {showAddWatchers && (
        <AddWatchersModal
          watchroomId={watchroomId}
          existingUserIds={room.members.map((m) => m.userId)}
          onAdded={(member) =>
            mutateRoom(
              (prev) =>
                prev && !prev.members.some((m) => m.userId === member.userId)
                  ? { ...prev, members: [...prev.members, member] }
                  : prev,
              { revalidate: false }
            )
          }
          onClose={() => setShowAddWatchers(false)}
        />
      )}
    </div>
  );
};

function MemberAvatar({
  user,
  online,
  isCreator,
  canRemove,
  onRemove,
}: {
  user: WatchroomUser;
  online: boolean;
  isCreator: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const name = user.username || "Unknown";
  return (
    <div className="flex flex-col items-center w-14" title={name}>
      <div className="relative">
        <Link href={`/user/${user.id}`} aria-label={`View ${name}'s profile`}>
          <Image
            src={user.image || "/images/default-profile-image.svg"}
            alt={name}
            width={40}
            height={40}
            className="w-10 h-10 rounded-full object-cover hover:ring-2 hover:ring-white/60"
          />
        </Link>
        {/* online indicator */}
        <span
          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-gray-900 pointer-events-none ${
            online ? "bg-green-500" : "bg-gray-500"
          }`}
        />
        {canRemove && (
          <button
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="absolute -top-1.5 -right-1.5 bg-black text-white text-[10px] w-4 h-4 rounded-full border border-gray-500 hover:bg-red-600 flex items-center justify-center"
          >
            ×
          </button>
        )}
      </div>
      <Link
        href={`/user/${user.id}`}
        className="text-[11px] text-gray-300 truncate w-full text-center mt-1 hover:text-white"
      >
        {isCreator ? `${name} ★` : name}
      </Link>
    </div>
  );
}

function ChatMessageRow({
  message,
  isOwn,
}: {
  message: WatchroomMessage;
  isOwn: boolean;
}) {
  const name = message.user?.username || "Unknown";
  return (
    <div className={`flex items-start gap-2 ${isOwn ? "flex-row-reverse" : ""}`}>
      <Image
        src={message.user?.image || "/images/default-profile-image.svg"}
        alt={name}
        width={28}
        height={28}
        className="w-7 h-7 rounded-full object-cover mt-1 flex-shrink-0"
      />
      <div
        className={`max-w-[75%] rounded-lg px-3 py-2 ${
          isOwn ? "bg-gray-600" : "bg-gray-700"
        }`}
      >
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold text-gray-200">{name}</span>
          <span className="text-[10px] text-gray-400">
            {formatDate(message.createdAt)}
          </span>
        </div>
        <p className="text-sm text-gray-100 whitespace-pre-wrap break-words">
          {message.content}
        </p>
      </div>
    </div>
  );
}

function AddWatchersModal({
  watchroomId,
  existingUserIds,
  onAdded,
  onClose,
}: {
  watchroomId: string;
  existingUserIds: string[];
  onAdded: (member: WatchroomMember) => void;
  onClose: () => void;
}) {
  const { showNotification } = useNotification();
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm, 400);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);
  const [addedUserIds, setAddedUserIds] = useState<string[]>([]);

  const { data, isLoading } = useSWR<{ users: WatchroomUser[] }>(
    debouncedSearchTerm.trim().length >= 2
      ? `/api/user/search?query=${encodeURIComponent(debouncedSearchTerm)}`
      : null
  );
  const results = data?.users ?? [];

  const handleAdd = async (u: WatchroomUser) => {
    setAddingUserId(u.id);
    try {
      const res = await fetch(`/api/watchrooms/${watchroomId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to add watcher");
      }
      const member: WatchroomMember = await res.json();
      setAddedUserIds((prev) => [...prev, u.id]);
      onAdded(member);
    } catch (error) {
      showNotification({
        message:
          error instanceof Error ? error.message : "Failed to add watcher",
        type: "error",
      });
    } finally {
      setAddingUserId(null);
    }
  };

  return (
    <BaseModal onClose={onClose} ariaLabel="Add watchers">
      <div
        style={{
          background: "linear-gradient(20deg, #333, #333 50%, #eee)",
        }}
        className="relative w-full max-w-md bg-gray-900 p-4 rounded shadow-lg"
      >
        <button
          onClick={onClose}
          className="absolute top-[-3px] right-2 text-gray-400 hover:text-gray-200 text-2xl"
        >
          &times;
        </button>
        <h2 className="text-xl font-bold mb-4">Add Watchers</h2>

        <div className="relative mb-3">
          <div className="absolute left-3 top-1/2 -translate-y-1/2">
            {isLoading ? (
              <Loader />
            ) : (
              <SearchIcon className="w-5 h-5 text-gray-400" />
            )}
          </div>
          <input
            type="text"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 p-2 bg-gray-800/50 text-white rounded-full border border-gray-600 focus:outline-none"
            placeholder="Search users by username..."
          />
        </div>

        <div className="max-h-60 overflow-y-auto space-y-1">
          {debouncedSearchTerm.trim().length >= 2 &&
            !isLoading &&
            results.length === 0 && (
              <p className="text-sm text-gray-400 py-2">No users found.</p>
            )}
          {results.map((u) => {
            const alreadyIn =
              existingUserIds.includes(u.id) || addedUserIds.includes(u.id);
            return (
              <div
                key={u.id}
                className="flex items-center gap-3 px-2 py-2 rounded hover:bg-gray-700/50"
              >
                <Image
                  src={u.image || "/images/default-profile-image.svg"}
                  alt={u.username || "User"}
                  width={32}
                  height={32}
                  className="w-8 h-8 rounded-full object-cover"
                />
                <span className="flex-1 truncate">
                  {u.username || "Unknown"}
                </span>
                {alreadyIn ? (
                  <span className="text-xs text-gray-400">Added</span>
                ) : (
                  <button
                    onClick={() => handleAdd(u)}
                    disabled={addingUserId === u.id}
                    className="text-xl text-blue-400 hover:text-blue-200 min-w-[24px] flex justify-center"
                  >
                    {addingUserId === u.id ? <Loader /> : "+"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </BaseModal>
  );
}

export default WatchroomPage;
