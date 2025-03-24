"use client";

// core
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// types
import { Watchlist } from "@/types/Watchlist";

// contexts
import { useUser } from "@/contexts/UserContext";

// components
import Loader from "@/app/components/icons/Loader";
import WatchlistCardSkeleton from "@/app/components/skeletons/WatchlistCardSkeleton";

const AllWatchlistsPage = () => {
  const { user } = useUser();
  const router = useRouter();

  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [upvotingWatchlistId, setUpvotingWatchlistId] = useState<string | null>(
    null
  );
  const [searchTerm, setSearchTerm] = useState("");

  // 1) fetch all watchlists with flag ?all=true
  useEffect(() => {
    const fetchAllWatchlists = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/watchlists?all=true");
        if (!res.ok) {
          throw new Error("Failed to fetch all watchlists");
        }
        const data: Watchlist[] = await res.json();
        setWatchlists(data);
      } catch (error) {
        console.error("Error fetching all watchlists:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAllWatchlists();
  }, []);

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
      // remove from local state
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
        {/* IF NO WATCHLISTS */}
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
                  // Entire card is clickable except for the delete button
                  onClick={() =>
                    router.push(`/protected/watchlists/${watchlist.id}`)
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
                  {/* Top row: left (title+desc), right (# items + upvotes) */}
                  <div className="flex items-center justify-between mb-2">
                    {/* Left side: Title & Description */}
                    <div className="mr-4">
                      <h2 className="text-lg font-bold mb-1">
                        {watchlist.title}
                      </h2>
                      {watchlist.description && (
                        <p className="text-sm text-gray-300">
                          {watchlist.description}
                        </p>
                      )}
                    </div>
                    {/* Right side: # items & upvotes */}
                    <div className="ml-4">
                      <h2 className="text-lg font-bold mb-1">
                        {watchlist.mediaItems.length}{" "}
                        {watchlist.mediaItems.length > 1 ? "items" : "item"}
                      </h2>
                      <p className="text-sm text-gray-300">
                        {watchlist?.upvotes?.length}{" "}
                        {watchlist?.upvotes?.length > 1 ? "upvotes" : "upvote"}
                      </p>
                    </div>
                  </div>

                  {/* Bottom center: Delete or Upvote button based on ownership */}
                  {isOwner ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteWatchlist(watchlist.id);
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
      </div>
    </div>
  );
};

export default AllWatchlistsPage;
