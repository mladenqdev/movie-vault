// src/app/[media]/[id]/discussion/page.tsx
"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, FormEvent, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import DOMPurify from "dompurify";

import { useUser } from "@/contexts/UserContext";
import { UserData } from "@/types/UserData";

import Loader from "@/app/components/icons/Loader";
import { DiscussionMessage } from "@/types/DiscussionMessage";
import { MediaDetail } from "@/types/MediaDetail";
import { supabase } from "@/lib/supabaseClient";
import dynamic from "next/dynamic";

import { formatDate, stripHtml } from "@/lib/helpers/formatting";

// dynamically import ReactQuill
const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });
import "react-quill-new/dist/quill.snow.css";
import ReviewsPageSkeleton from "@/app/components/skeletons/ReviewsPageSkeleton";

interface MessageRowProps {
  message: DiscussionMessage;
  onUpdateMessage: (messageId: string, newContent: string) => void;
  user: UserData | null;
}

export default function DiscussionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageFromUrl = parseInt(searchParams.get("page") || "0", 10);
  const { user } = useUser();
  const { media, id } = useParams() as { media: string; id: string };
  const [postingMessage, setPostingMessage] = useState(false);

  // basic states
  const [mediaDetail, setMediaDetail] = useState<MediaDetail | null>(null);
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);

  function handleUpdateMessage(messageId: string, newContent: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, content: newContent, edited: true } : m
      )
    );
  }

  // starting with page=0 => means last page not yet computed
  const [page, setPage] = useState<number>(pageFromUrl > 0 ? pageFromUrl : 1);
  const pageSize = 20;
  const [totalCount, setTotalCount] = useState<number>(0);

  function updatePage(newPage: number) {
    setPage(newPage);
    // push or replace the URL with ?page=newPage
    const current = new URL(window.location.href);
    current.searchParams.set("page", String(newPage));
    // using replace() as to not add to history if user just pages around
    router.replace(current.toString(), { scroll: false });
  }

  // ui states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // new message
  const [newMessage, setNewMessage] = useState("");

  // for auto-scrolling and scroll to the top
  const lastMessageRef = useRef<HTMLDivElement | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    function handleScroll() {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    }

    window.addEventListener("scroll", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // on mount, decide which page to load: from URL (if provided) or compute last page.
  useEffect(() => {
    if (!media || !id) return;

    const searchParams = new URL(window.location.href).searchParams;
    const pageParam = searchParams.get("page");
    const initialPage = pageParam ? parseInt(pageParam, 10) : 0;

    if (initialPage && initialPage > 0) {
      // use the page from the URL
      setPage(initialPage);
    } else {
      // no valid page provided; fetch totalCount to compute last page.
      async function init() {
        try {
          // small request to get totalCount only
          const smallRes = await fetch(
            `/api/discussion?mediaType=${media}&tmdbId=${id}&page=1&pageSize=1`
          );
          if (!smallRes.ok) throw new Error("Failed to fetch totalCount");
          const smallJson = await smallRes.json();
          const count = smallJson.totalCount || 0;
          setTotalCount(count);

          // compute the last page number
          const lastPage = Math.max(1, Math.ceil(count / pageSize));
          setPage(lastPage);

          // update the URL to include the last page
          const currentUrl = new URL(window.location.href);
          currentUrl.searchParams.set("page", String(lastPage));
          router.replace(currentUrl.toString(), { scroll: false });
        } catch (err) {
          if (err instanceof Error) setError(err.message);
          else setError("Unknown error occurred");
        }
      }
      init();
    }
  }, [media, id, router, pageSize]);

  // whenever page changes (and page>0), fetch that page
  useEffect(() => {
    if (!media || !id) return;
    if (page < 1) return;

    async function fetchPageData() {
      setLoading(true);
      setError(null);

      try {
        // fetch media detail if not loaded
        if (!mediaDetail) {
          const mediaRes = await fetch(`/api/media/${media}/${id}`);
          if (!mediaRes.ok) throw new Error("Failed to fetch media details");
          const mediaJson = await mediaRes.json();
          setMediaDetail(mediaJson);
        }

        // fetch the actual messages for this page
        const discRes = await fetch(
          `/api/discussion?mediaType=${media}&tmdbId=${id}&page=${page}&pageSize=${pageSize}`
        );
        if (!discRes.ok) throw new Error("Failed to fetch discussion messages");
        const discJson = await discRes.json();

        setMessages(discJson.messages);
        setTotalCount(discJson.totalCount);
      } catch (err) {
        if (err instanceof Error) setError(err.message);
        else setError("Unknown error occurred");
      } finally {
        setLoading(false);
      }
    }

    fetchPageData();
  }, [page, media, id, mediaDetail]);

  // scroll to bottom each time messages load
  useEffect(() => {
    if (messages.length > 0 && lastMessageRef.current && page) {
      lastMessageRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, page]);

  // supabase realtime
  useEffect(() => {
    if (!media || !id) return;

    const channel = supabase
      .channel("discussion-channel")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "DiscussionMessage",
          filter: `tmdbId=eq.${id}`,
        },
        async (payload) => {
          const newRow = payload.new as DiscussionMessage & {
            mediaType: string;
            tmdbId: string;
          };

          if (newRow.mediaType !== media || newRow.tmdbId !== id) return;

          // fetch single message to get user
          const singleRes = await fetch(`/api/discussion/${newRow.id}`);
          if (!singleRes.ok) return;
          const fullMsg = (await singleRes.json()) as DiscussionMessage;

          // increment totalCount
          setTotalCount((prev) => {
            const updated = prev + 1;
            const lastPage = Math.ceil(updated / pageSize);
            // if user is on last page, append
            if (page === lastPage) {
              setMessages((prevMsgs) => {
                if (prevMsgs.some((m) => m.id === fullMsg.id)) return prevMsgs;
                return [...prevMsgs, fullMsg];
              });
            }
            return updated;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [media, id, page, pageSize]);

  // post a new message
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPostingMessage(true);

    try {
      const res = await fetch("/api/discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: media,
          tmdbId: id,
          content: newMessage,
        }),
      });
      if (!res.ok) throw new Error("Failed to post message");

      setNewMessage("");
      // jump to last page
      const updatedCount = totalCount + 1;
      const newLastPage = Math.max(1, Math.ceil(updatedCount / pageSize));
      updatePage(newLastPage);
    } catch (err) {
      console.error("Error posting message:", err);
    }

    setPostingMessage(false);
  };

  if (loading) return <ReviewsPageSkeleton isMyReviews={false} />;
  if (error) return <p className="text-white">Error: {error}</p>;
  if (!mediaDetail) return <p className="text-white">Media not found.</p>;

  const displayTitle =
    mediaDetail.title ||
    mediaDetail.name ||
    mediaDetail.original_title ||
    "Untitled";
  const releaseYear = mediaDetail.release_date
    ? mediaDetail.release_date.slice(0, 4)
    : mediaDetail.year;
  const posterUrl = mediaDetail.poster_path
    ? `https://image.tmdb.org/t/p/w300/${mediaDetail.poster_path}`
    : "/images/no-poster.png";
  const backdropUrl = mediaDetail.backdrop_path
    ? `https://image.tmdb.org/t/p/original/${mediaDetail.backdrop_path}`
    : "/images/search-cover.jpg";

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div
      style={{
        backgroundImage: `url(${backdropUrl})`,
      }}
      className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white pb-8 bg-cover bg-center relative"
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-black opacity-80" />
      {/* header */}
      <div className="max-w-[1044px] mx-auto px-[10px] py-8 z-10 relative">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">
            {displayTitle}
            {releaseYear ? ` (${releaseYear})` : ""}: Discussion Board
          </h1>
          <div
            className="cursor-pointer ml-4"
            onClick={() => router.push(`/${media}/${id}`)}
          >
            <Image
              src={posterUrl}
              alt={displayTitle}
              width={50}
              height={50}
              className="object-cover rounded border border-gray-600"
            />
          </div>
        </div>
      </div>

      {/* messages */}
      <div className="max-w-[1044px] mx-auto px-[10px] z-10 relative">
        {messages.length === 0 ? (
          <p className="mb-4">No messages found for this page.</p>
        ) : (
          <div className="space-y-4 mb-8">
            {messages.map((msg, idx) => {
              const isLast = idx === messages.length - 1;
              return (
                <div key={msg.id} ref={isLast ? lastMessageRef : undefined}>
                  <MessageRow
                    message={msg}
                    user={user}
                    onUpdateMessage={handleUpdateMessage}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* new message form */}
      <div className="max-w-[1044px] mx-auto px-[10px] z-10 relative">
        <form onSubmit={handleSubmit} className="flex flex-col space-y-2">
          <ReactQuill
            value={newMessage}
            onChange={setNewMessage}
            theme="snow"
            placeholder="Write your message..."
            modules={{
              toolbar: [
                [{ header: [1, 2, 3, false] }],
                ["blockquote"],
                ["bold", "italic", "underline"],
                [{ list: "ordered" }, { list: "bullet" }],
                ["clean"],
              ],
            }}
            className="bg-gray-700 text-white rounded p-2 focus:outline-none"
          />
          <button
            type="submit"
            disabled={postingMessage || !stripHtml(newMessage)?.length}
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
              self-start
              disabled:opacity-80
              disabled:hover:bg-gray-200
              disabled:hover:text-black
              disabled:cursor-not-allowed
            "
          >
            Post Message
          </button>
        </form>
      </div>
      {/* pagination controls */}
      {totalPages > 1 && (
        <div className="max-w-[1044px] mx-auto px-[10px] mb-4 mt-2 flex items-center space-x-4 justify-center z-10 relative">
          <button
            onClick={() => updatePage(Math.max(page - 1, 1))}
            disabled={page <= 1}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-3 
              py-1 
              hover:bg-[#444]
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
              disabled:opacity-50
              disabled:hover:bg-gray-200
              disabled:hover:text-black
            "
          >
            Prev
          </button>

          <PageNumbers
            currentPage={page}
            totalPages={totalPages}
            onPageChange={updatePage}
          />

          <button
            onClick={() => updatePage(Math.max(page + 1, 1))}
            disabled={page >= totalPages}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-3 
              py-1 
              hover:bg-[#444]
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
              disabled:opacity-50
              disabled:hover:bg-gray-200
              disabled:hover:text-black
            "
          >
            Next
          </button>

          <GoToPageForm
            onGo={updatePage}
            totalPages={totalPages}
            currentPage={page}
          />
        </div>
      )}
      {/* scroll to top btn */}
      {showScrollTop && (
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="
            fixed
            bottom-4
            right-4
            bg-gray-700
            hover:bg-gray-600
            text-white
            px-3 py-2
            rounded-full
            shadow-lg
            transition-colors
            duration-300
            z-50
            text-[20px]
          "
          aria-label="Scroll back to top"
        >
          ↑
        </button>
      )}
    </div>
  );
}

/** page numbers component */
function PageNumbers({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  const pagesToShow = 5;
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, start + pagesToShow - 1);

  const pageArray: number[] = [];
  for (let p = start; p <= end; p++) {
    pageArray.push(p);
  }

  return (
    <div className="flex space-x-1">
      {pageArray.map((p) => (
        <button
          key={p}
          onClick={() => onPageChange(p)}
          className={`px-2 py-1 rounded ${
            p === currentPage
              ? "bg-gray-600 font-bold"
              : "bg-gray-700 opacity-50"
          }`}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

/** go-to page component */
function GoToPageForm({
  onGo,
  totalPages,
  currentPage,
}: {
  onGo: (p: number) => void;
  totalPages: number;
  currentPage: number;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempPage, setTempPage] = useState("");
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Close the popover if user clicks outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleToggle() {
    setTempPage(String(currentPage));
    setIsOpen((prev) => !prev);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const num = parseInt(tempPage, 10);
    if (!isNaN(num) && num >= 1 && num <= totalPages) {
      onGo(num);
    }
    setIsOpen(false);
  }

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center space-x-1 text-gray-400 hover:text-gray-200"
      >
        <span>
          Page {currentPage} of {totalPages}
        </span>

        <span className="text-sm">{!isOpen ? "▲" : "▼"}</span>
      </button>

      {isOpen && (
        <div
          className="absolute left-0 bottom-full mb-2 w-40 bg-gray-800 border border-gray-600 p-3 rounded shadow z-50"
          style={{ minWidth: "150px" }}
        >
          <form onSubmit={handleSubmit} className="flex flex-col space-y-2">
            <input
              type="text"
              value={tempPage}
              onChange={(e) => setTempPage(e.target.value)}
              placeholder="Page number"
              className="w-full bg-gray-700 text-white rounded px-2 py-1 focus:outline-none text-center"
            />
            <button
              type="submit"
              className="bg-gray-700 text-white px-2 py-1 rounded hover:bg-gray-600"
            >
              Go
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function MessageRow({ message, user, onUpdateMessage }: MessageRowProps) {
  const [editMode, setEditMode] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const userAuthor = message.user;
  const isOwner = message.user.id === user?.id;
  const userName = userAuthor?.username || userAuthor?.email || "Unknown";

  async function handleUpdateMessage() {
    try {
      setIsUpdating(true);

      const res = await fetch(`/api/discussion/${message.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editContent }),
      });
      if (!res.ok) {
        throw new Error("Failed to update message");
      }

      onUpdateMessage(message.id, editContent);
      setEditMode(false);
    } catch (err) {
      console.error("Error saving message:", err);
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <div className="flex items-start gap-4 bg-gray-800 p-2 py-6 rounded relative">
      {/* left: user info */}
      <div className="w-20 flex-shrink-0 text-center">
        {userAuthor?.id ? (
          <Link href={`/user/${userAuthor.id}`} className="group">
            <Image
              src={userAuthor?.image || "/images/default-profile-image.svg"}
              alt="Avatar"
              width={64}
              height={64}
              className="rounded-full object-cover mx-auto group-hover:ring-2 group-hover:ring-white/60"
            />
            <p className="mt-2 text-sm text-gray-200 truncate group-hover:text-white">
              {userName}
            </p>
          </Link>
        ) : (
          <>
            <Image
              src={userAuthor?.image || "/images/default-profile-image.svg"}
              alt="Avatar"
              width={64}
              height={64}
              className="rounded-full object-cover mx-auto"
            />
            <p className="mt-2 text-sm text-gray-200 truncate">{userName}</p>
          </>
        )}
      </div>

      {/* right: message content */}
      {editMode ? (
        <div className="bg-gray-700 p-3 rounded w-full">
          <ReactQuill
            value={editContent}
            onChange={setEditContent}
            theme="snow"
            modules={{
              toolbar: [
                [{ header: [1, 2, 3, false] }],
                ["blockquote"],
                ["bold", "italic", "underline"],
                [{ list: "ordered" }, { list: "bullet" }],
                ["clean"],
              ],
            }}
            className="bg-gray-700 text-white rounded focus:outline-none"
          />
          <div className="mt-2 flex space-x-2">
            <button
              onClick={handleUpdateMessage}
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
                w-[68px] 
                flex 
                justify-center
              "
            >
              {isUpdating ? <Loader /> : "Update"}
            </button>
            <button
              onClick={() => {
                setEditMode(false);
                setEditContent(message.content);
              }}
              className="text-gray-400 hover:underline"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1">
          <div className="bg-gray-700 p-3 rounded">
            <div
              className="text-gray-100 message-content"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(message.content),
              }}
            />
          </div>
        </div>
      )}

      {isOwner && (
        <button
          type="button"
          className="text-[14px] text-white absolute right-[10px] top-[1px]"
          onClick={() => setEditMode(true)}
        >
          Edit
        </button>
      )}

      {message.edited && (
        <span className="text-xs text-gray-400 absolute left-[3px] bottom-[3px]">
          Edited
        </span>
      )}

      <span className="text-xs text-gray-400 absolute right-[3px] bottom-[3px]">
        Posted {formatDate(message.createdAt)}
      </span>
    </div>
  );
}
