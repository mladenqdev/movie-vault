"use client";

// core
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// types
import { Watchlist } from "@/types/Watchlist";

// contexts
import { useUser } from "@/contexts/UserContext";

// components
import ConfirmDialog from "@/app/components/ConfirmDialog";
import Loader from "@/app/components/icons/Loader";
import WatchlistCardSkeleton from "@/app/components/skeletons/WatchlistCardSkeleton";

const PAGE_SIZE = 12;

const AllWatchlistsPage = () => {
  const { user } = useUser();
  const router = useRouter();

  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [upvotingWatchlistId, setUpvotingWatchlistId] = useState<string | null>(
    null
  );
  const [watchlistToDelete, setWatchlistToDelete] = useState<string | null>(
    null
  );
  const [searchTerm, setSearchTerm] = useState("");

  // fetch the first page of all-user watchlists
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(
          `/api/watchlists?all=true&page=1&pageSize=${PAGE_SIZE}`
        );
        if (!res.ok) throw new Error("Failed to fetch watchlists");
        const data = await res.json();
        setWatchlists(data.watchlists);
        setHasMore(data.hasMore);
      } catch (error) {
        console.error("Error fetching watchlists:", error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/watchlists?all=true&page=${nextPage}&pageSize=${PAGE_SIZE}`
      );
      if (!res.ok) throw new Error("Failed to load more watchlists");
      const data = await res.json();
      setWatchlists((prev) => [...prev, ...data.watchlists]);
      setHasMore(data.hasMore);
      setPage(nextPage);
    } catch (error) {
      console.error("Error loading more watchlists:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  // 2) filter watchlists by searchTerm (title + description)
  const filteredWatchlists = watchlists.filter((wl) => {
    if (!searchTerm.trim()) return true;
    const combined = (wl.title + " " + (wl.description || "")).toLowerCase();
    return combined.includes(searchTerm.toLowerCase());
  });

  const handleDeleteWatchlist = async (watchlistId: string) => {
    try {
      const res = await fetch(`/api/watchlists/${watchlistId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Failed to delete watchlist");
      }
      // remove from local state without refetching
      setWatchlists((prev) => prev.filter((w) => w.id !== watchlistId));
    } catch (error) {
      console.error("Error deleting watchlist:", error);
    }
  };

  const handleUpvote = async (watchlistId: string) => {
    setUpvotingWatchlistId(watchlistId);
    try {
      const res = await fetch(`/api/upvotes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetType: "watchlist",
          targetId: watchlistId,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to upvote watchlist");
      }

      // update local state, each watchlist has an array `upvotes`
      setWatchlists((prev) =>
        prev.map((w) => {
          if (w.id === watchlistId) {
            // only update if current user hasn't upvoted yet.
            if (!w.upvotes.some((upvote) => upvote.userId === user?.id)) {
              return {
                ...w,
                // add a new temp upvote object for the current user.
                upvotes: [
                  ...w.upvotes,
                  { id: "temp", userId: user?.id || "", watchlistId: w.id },
                ],
              };
            }
          }
          return w;
        })
      );
    } catch (error) {
      console.error("Error upvoting watchlist:", error);
    } finally {
      setUpvotingWatchlistId(null);
    }
  };

  return (
    <div
      style={{
        backgroundImage: "url('/images/search-cover.jpg')",
      }}
      className="
        min-h-[calc(100vh-71.5px)]
        text-white
        pb-8
        pt-0
        bg-cover
        bg-center
        relative
      "
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="text-white max-w-[1044px] mx-auto px-[10px] py-8 z-[9] relative">
        {/* header row: "all watchlists" on left, search on right if more than 10 */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-semibold">Watchlists</h1>
          {watchlists.length > 10 && (
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search watchlists..."
              className="
                p-2 text-sm
                bg-gray-700 text-white
                rounded-full
                border border-gray-600
                focus:outline-none focus:ring-0
              "
            />
          )}
        </div>
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {[...Array(4)].map((_, i) => (
              <WatchlistCardSkeleton key={i} />
            ))}
          </div>
        )}

        {filteredWatchlists.length === 0 && !loading ? (
          <p>No watchlists found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {filteredWatchlists.map((watchlist) => {
              const isOwner = watchlist.userId === user?.id;
              const isUpvoted = watchlist.upvotes.some(
                (upvote) => upvote.userId === user?.id
              );
              const upvoteText = isUpvoted ? "Upvoted" : "Upvote";

              return (
                <div
                  key={watchlist.id}
                  onClick={() =>
                    router.push(`/watchlists/${watchlist.id}`)
                  }
                  className="
                            relative
                            w-full
                            p-4
                            bg-[rgba(68,68,68,0.9)]
                            opacity-80
                            rounded
                            shadow-md
                            transition-all
                            hover:scale-[1.02]
                            hover:opacity-100
                            hover:shadow-lg
                            cursor-pointer
                        "
                >
                  {/* top row: left (title+desc), right (# items + upvotes) */}
                  <div className="flex justify-between mb-2">
                    {/* left side: title & description */}
                    <div className="flex-1 min-w-0 mr-4">
                      <h2 className="text-lg font-bold mb-1 truncate">
                        {watchlist.title}
                      </h2>
                      {watchlist.description && (
                        <p className="text-sm text-gray-300 line-clamp-2">
                          {watchlist.description}
                        </p>
                      )}
                    </div>
                    {/* right side: # items & upvotes */}
                    <div className="flex-shrink-0 ml-4 text-right">
                      <h2 className="text-lg font-bold mb-1 whitespace-nowrap">
                        {watchlist.mediaItems.length}{" "}
                        {watchlist.mediaItems.length > 1 ? "items" : "item"}
                      </h2>
                      <p className="text-sm text-gray-300 whitespace-nowrap">
                        {watchlist?.upvotes?.length}{" "}
                        {watchlist?.upvotes?.length > 1 ? "upvotes" : "upvote"}
                      </p>
                    </div>
                  </div>

                  {/* bottom center: delete or upvote button based on ownership */}
                  {isOwner ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setWatchlistToDelete(watchlist.id);
                      }}
                      className="
                        absolute
                        bottom-[-11px]
                        sm:bottom-[-10px]
                        left-1/2
                        -translate-x-1/2
                        bg-black
                        text-white
                        text-[12px]    
                        sm:text-sm
                        rounded
                        px-1
                        py-0.5
                        sm:px-2
                        sm:py-1
                        hover:bg-red-600
                        border
                        border-white
                        "
                    >
                      Delete
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUpvote(watchlist.id);
                      }}
                      className={`
                            flex
                            justify-center
                            absolute
                            bottom-[-11px]
                            sm:bottom-[-10px]
                            left-1/2
                            -translate-x-1/2
                            ${isUpvoted ? "bg-blue-500" : "bg-black"}
                            ${
                              isUpvoted
                                ? "pointer-events-none"
                                : "pointer-events-auto"
                            }
                            text-white
                            text-[12px]    
                            sm:text-sm
                            rounded
                            px-1
                            py-0.5
                            sm:px-2
                            sm:py-1
                            min-w-[62px]
                            hover:bg-blue-500
                            border
                            border-white`}
                    >
                      {upvotingWatchlistId === watchlist.id ? (
                        <Loader />
                      ) : (
                        upvoteText
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* load more (hidden while searching, since search only covers loaded pages) */}
        {hasMore && !searchTerm.trim() && (
          <div className="flex justify-center pt-8">
            <button
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="
                bg-gray-200
                text-black
                rounded-full
                px-5
                py-2
                hover:bg-[#444]
                hover:text-white
                transition-colors
                duration-300
                ease-in-out
                disabled:opacity-60
                min-w-[120px]
                flex
                justify-center
              "
            >
              {loadingMore ? <Loader /> : "Load more"}
            </button>
          </div>
        )}

        {/* delete confirmation */}
        {watchlistToDelete && (
          <ConfirmDialog
            message="This will permanently delete the watchlist and all of its items."
            onConfirm={async () => {
              await handleDeleteWatchlist(watchlistToDelete);
              setWatchlistToDelete(null);
            }}
            onCancel={() => setWatchlistToDelete(null)}
          />
        )}
      </div>
    </div>
  );
};

export default AllWatchlistsPage;
