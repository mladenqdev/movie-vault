"use client";

// core
import { useEffect, useState, useRef } from "react";
import useSWR from "swr";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useDebounce } from "use-debounce";

// types
import { Watchlist, WatchlistMedia } from "@/types/Watchlist";
import { MediaDetail } from "@/types/MediaDetail";

// contexts
import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

// utility
import { watchlistToMediaDetail } from "@/lib/helpers/typeConversion";
import { isOlderThanXMonths } from "@/lib/helpers/dateUtils";

// components
import ConfirmDialog from "@/app/components/ConfirmDialog";
import Loader from "@/app/components/icons/Loader";
import SearchIcon from "@/app/components/icons/SearchIcon";
import MediaCard from "@/app/components/MediaCard";
import SingleWatchlistSkeleton from "@/app/components/skeletons/SingleWatchlistSkeleton";

const refreshWatchlistItems = async (watchlist: Watchlist) => {
  const updatedItems = await Promise.all(
    watchlist.mediaItems.map(async (item) => {
      // use existing endpoint to get fresh data
      const response = await fetch(
        `/api/media/${item.mediaType}/${item.tmdbId}`
      );
      if (!response.ok) throw new Error("Could not refresh media details");
      const freshData = await response.json();

      return {
        ...item,
        title: freshData.title || item.title,
        overview: freshData.overview || item.overview,
        posterPath: freshData.poster_path
          ? `https://image.tmdb.org/t/p/w500/${freshData.poster_path.replace(/^\/+/, "")}`
          : item.posterPath,
        ratings: freshData.ratings || item.ratings,
      };
    })
  );

  // update watchlist with fresh data
  const response = await fetch(`/api/watchlists/${watchlist.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mediaItems: updatedItems,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to update watchlist items");
  }

  return response.json();
};

const SingleWatchlistPage = () => {
  const { user } = useUser();
  const { showNotification } = useNotification();
  const { watchlistId } = useParams() as { watchlistId: string };

  // watchlist data
  const {
    data: watchlistData,
    isLoading: loadingWatchlist,
    mutate: mutateWatchlist,
  } = useSWR<{ data: Watchlist }>(
    watchlistId ? `/api/watchlists/${watchlistId}` : null
  );
  const watchlist = watchlistData?.data ?? null;

  const isOwner = watchlist?.userId === user?.id;

  // search state
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm, 400);
  const [searchResultId, setSearchResultId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<MediaDetail | null>(null);

  const { data: searchData, isLoading: loadingSearch } = useSWR<{
    results: MediaDetail[];
  }>(
    debouncedSearchTerm.trim()
      ? `/api/tmdb/search?query=${encodeURIComponent(debouncedSearchTerm)}`
      : null
  );
  const searchResults = searchData?.results ?? [];

  // ref for the search dropdown container (to detect outside clicks)
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // refresh stale data truly in the background — don't block rendering
  // (safe from loops: the refreshed data has a fresh lastUpdated)
  // owner-only: the PUT is rejected with 403 for anyone else
  useEffect(() => {
    if (!watchlist || !isOwner) return;
    if (
      isOlderThanXMonths(
        watchlist.lastUpdated ? new Date(watchlist.lastUpdated) : null,
        3
      )
    ) {
      refreshWatchlistItems(watchlist)
        .then(({ data: updatedData }) =>
          mutateWatchlist({ data: updatedData }, { revalidate: false })
        )
        .catch((err) => console.error("Background refresh failed:", err));
    }
  }, [watchlist, isOwner, mutateWatchlist]);

  // hide dropdown when clicking outside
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

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  const handleDelete = async (item: MediaDetail) => {
    if (!watchlist) return;

    // Use the saved row id so movie and TV ids cannot collide.
    const foundItem = watchlist.mediaItems.find(
      (wm) => wm.id === item.watchlistItemId
    );

    if (!foundItem) {
      console.warn("Item not found in watchlist:", item.tmdbId);
      return;
    }

    setSearchResultId(item.tmdbId);

    try {
      const res = await fetch(
        `/api/watchlists/${watchlistId}/${foundItem.id}`,
        {
          method: "DELETE",
        }
      );
      if (!res.ok) {
        throw new Error("Failed to delete item");
      }
      // remove from the cached watchlist without refetching
      await mutateWatchlist(
        (prev) =>
          prev
            ? {
                data: {
                  ...prev.data,
                  mediaItems: prev.data.mediaItems.filter(
                    (wm) => wm.id !== foundItem.id
                  ),
                },
              }
            : prev,
        { revalidate: false }
      );
      showNotification({
        message: "Media deleted successfully!",
        type: "success",
      });
    } catch (error) {
      console.error("Error deleting watchlist item:", error);
    } finally {
      setSearchResultId(null);
    }
  };

  const handleAddItem = async (item: MediaDetail) => {
    const mediaType = item.media_type;
    const tmdbId = String(item.id);
    const title = item.title || item.name || item.original_title || "Untitled";
    const posterPath = item.poster_path
      ? `https://image.tmdb.org/t/p/w500/${item.poster_path}`
      : "/images/no-poster.png";
    const releaseYear =
      item.release_date?.slice(0, 4) || item.first_air_date?.slice(0, 4) || "";
    const overview = item.overview || "";
    const ratings = Array.isArray(item.ratings) ? item.ratings : [];
    const released = item.released || releaseYear;

    setSearchResultId(String(item.id));
    try {
      const res = await fetch(`/api/watchlists/${watchlistId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId,
          mediaType,
          title,
          posterPath,
          overview,
          ratings,
          released,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to add media to watchlist");
      }
      const newItem: WatchlistMedia = await res.json();

      // instead of reloading the whole watchlist, update the cached data
      await mutateWatchlist(
        (prev) =>
          prev
            ? {
                data: {
                  ...prev.data,
                  mediaItems: [...prev.data.mediaItems, newItem],
                },
              }
            : prev,
        { revalidate: false }
      );

      // clear search input and dropdown
      setSearchTerm("");
      showNotification({
        message: "Media successfully added to watchlist!",
        type: "success",
      });
    } catch (error) {
      showNotification({
        message:
          error instanceof Error
            ? error.message
            : "Failed to add media to watchlist",
        type: "error",
      });
    } finally {
      setSearchResultId(null);
    }
  };

  const renderWatchlistItems = () => {
    if (!watchlist || watchlist.mediaItems.length === 0) {
      return <p>No items in this watchlist yet.</p>;
    }
    return (
      <div className="space-y-6 sm:space-y-6">
        {watchlist.mediaItems.map((item) => {
          const converted = watchlistToMediaDetail(item);

          return (
            <MediaCard
              key={item.id}
              result={converted}
              showDeleteButton={true}
              onDelete={(toDelete) => setItemToDelete(toDelete)}
              isOwner={isOwner}
              searchResultId={searchResultId}
            />
          );
        })}
      </div>
    );
  };

  if (loadingWatchlist) return <SingleWatchlistSkeleton />;
  if (!watchlist) return <p className="text-white">Watchlist not found.</p>;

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

      <div className="text-white max-w-[1044px] mx-auto px-[10px] py-6 z-[9] relative">
        <h1 className="text-2xl font-semibold mb-4">{watchlist.title}</h1>
        {watchlist.description && (
          <p className="text-sm text-gray-300 mb-4">{watchlist.description}</p>
        )}

        {/* search bar */}
        {isOwner && (
          <div className="relative mb-4">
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
              onChange={handleSearchChange}
              className="w-full pl-10 p-2 bg-gray-700 text-white rounded-full border border-gray-600 focus:outline-none"
              placeholder="Add a title to this list..."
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
                      onClick={() => handleAddItem(res)}
                    >
                      {/* poster thumbnail */}
                      <div className="relative w-[30px] h-[45px] flex-shrink-0">
                        <Image
                          src={posterUrl}
                          alt={displayTitle}
                          fill
                          className="object-cover rounded"
                        />
                      </div>
                      {/* textual info */}
                      <div className="flex flex-col ml-3 flex-1">
                        <span>{displayTitle}</span>
                        {displayYear && (
                          <span className="text-sm text-gray-400">
                            ({displayYear})
                          </span>
                        )}
                      </div>
                      {searchResultId === String(res.id) && <Loader />}
                      {/* add (plus) btn */}
                      <button className="text-xl text-blue-400 hover:text-blue-200 ml-4 relative bottom-[2px]">
                        +
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {renderWatchlistItems()}

        {/* delete confirmation */}
        {itemToDelete && (
          <ConfirmDialog
            message="This will remove the title from this watchlist."
            confirmLabel="Remove"
            loading={searchResultId === itemToDelete.tmdbId}
            onConfirm={async () => {
              await handleDelete(itemToDelete);
              setItemToDelete(null);
            }}
            onCancel={() => setItemToDelete(null)}
          />
        )}
      </div>
    </div>
  );
};

export default SingleWatchlistPage;
