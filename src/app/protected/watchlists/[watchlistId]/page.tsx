"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import Image from "next/image";
import Loader from "@/app/components/icons/Loader";
import SearchIcon from "@/app/components/icons/SearchIcon";
import { useDebounce } from "use-debounce";

import { Watchlist, WatchlistMedia } from "@/types/Watchlist";
import { MediaDetail } from "@/types/MediaDetail";

import MediaCard from "@/app/components/MediaCard";

import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

import { watchlistToMediaDetail } from "@/lib/helpers/typeConversion";
import { isOlderThanMonth } from "@/lib/helpers/dateUtils";

async function refreshWatchlistItems(watchlist: Watchlist) {
  // For each media item in watchlist
  const updatedItems = await Promise.all(
    watchlist.mediaItems.map(async (item) => {
      // Use existing endpoint to get fresh data
      const response = await fetch(
        `/api/media/${item.mediaType}/${item.tmdbId}`
      );
      const freshData = await response.json();

      return {
        ...item,
        title: freshData.title || item.title,
        overview: freshData.overview || item.overview,
        posterPath: freshData.poster_path
          ? `https://image.tmdb.org/t/p/w500/${freshData.poster_path}`
          : item.posterPath,
        ratings: freshData.ratings || item.ratings,
      };
    })
  );

  // Update watchlist with fresh data
  const response = await fetch(`/api/watchlists/${watchlist.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mediaItems: updatedItems,
      lastUpdated: new Date(),
    }),
  });

  return response.json();
}

export default function SingleWatchlistPage() {
  const { user } = useUser();
  const { showNotification } = useNotification();
  const { watchlistId } = useParams() as { watchlistId: string };

  // Watchlist state
  const [watchlist, setWatchlist] = useState<Watchlist | null>(null);
  const [loadingWatchlist, setLoadingWatchlist] = useState(true);

  const isOwner = watchlist?.userId === user?.id;

  // Search state
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm, 400);
  const [searchResults, setSearchResults] = useState<MediaDetail[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  // Ref for the search dropdown container (to detect outside clicks)
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Fetch watchlist on mount
  const fetchWatchlistData = useCallback(async () => {
    setLoadingWatchlist(true);
    try {
      const res = await fetch(`/api/watchlists/${watchlistId}`);
      if (!res.ok) {
        throw new Error("Failed to fetch watchlist");
      }
      const { data } = await res.json();
      setWatchlist(data);

      // Check if data is stale and needs refresh
      if (
        isOlderThanMonth(data.lastUpdated ? new Date(data.lastUpdated) : null)
      ) {
        // Update in background
        const { data: updatedData } = await refreshWatchlistItems(data);
        setWatchlist(updatedData);
      }
    } catch (error) {
      console.error("Error fetching watchlist:", error);
    } finally {
      setLoadingWatchlist(false);
    }
  }, [watchlistId]);

  useEffect(() => {
    if (watchlistId) {
      fetchWatchlistData();
    }
  }, [fetchWatchlistData, watchlistId]);

  // Whenever debouncedSearchTerm changes, fetch search results
  useEffect(() => {
    async function doSearch(query: string) {
      if (!query.trim()) {
        setSearchResults([]);
        return;
      }
      setLoadingSearch(true);
      try {
        const res = await fetch(
          `/api/tmdb/search?query=${encodeURIComponent(query)}`
        );
        if (!res.ok) {
          throw new Error("Failed to fetch search results");
        }
        const data = await res.json();
        setSearchResults(data.results || []);
      } catch (error) {
        console.error("Search error:", error);
      } finally {
        setLoadingSearch(false);
      }
    }

    if (debouncedSearchTerm) {
      void doSearch(debouncedSearchTerm);
    } else {
      setSearchResults([]);
    }
  }, [debouncedSearchTerm]);

  // Hide dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setSearchResults([]);
        setSearchTerm("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchTerm(e.target.value);
  }

  async function handleDelete(item: MediaDetail) {
    if (!watchlist) return;

    // 5A) find the watchlist item with watchlistItem.tmdbId === item.id
    const foundItem = watchlist.mediaItems.find(
      (wm) => wm.tmdbId === String(item.tmdbId)
    );

    if (!foundItem) {
      console.warn("Item not found in watchlist:", item.tmdbId);
      return;
    }

    // 5B) call DELETE /api/watchlists/[watchlistId]/[itemId]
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
      // 5C) remove from local state
      setWatchlist((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          mediaItems: prev.mediaItems.filter((wm) => wm.id !== foundItem.id),
        };
      });
      showNotification({
        message: "Media deleted successfully!",
        type: "success",
      });
    } catch (error) {
      console.error("Error deleting watchlist item:", error);
    }
  }

  // Add an item to the watchlist locally (updating local state instead of re-fetching)
  async function handleAddItem(item: MediaDetail) {
    const mediaType = item.media_type;
    const tmdbId = String(item.tmdbId);
    const title = item.title || item.name || item.original_title || "Untitled";
    const posterPath = item.poster_path
      ? `https://image.tmdb.org/t/p/w500/${item.poster_path}`
      : "/images/no-poster.png";
    const releaseYear =
      item.release_date?.slice(0, 4) || item.first_air_date?.slice(0, 4) || "";
    const overview = item.overview || "";
    const ratings = Array.isArray(item.ratings) ? item.ratings : [];
    const released = item.released || releaseYear;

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
        throw new Error("Failed to add item");
      }
      const newItem: WatchlistMedia = await res.json();

      // Instead of reloading the whole watchlist, update local state
      setWatchlist((prev) =>
        prev ? { ...prev, mediaItems: [newItem, ...prev.mediaItems] } : prev
      );

      // Clear search input and dropdown
      setSearchTerm("");
      setSearchResults([]);
      showNotification({
        message: "Media successfully added to watchlist!",
        type: "success",
      });
    } catch (err) {
      console.error("Error adding item:", err);
    }
  }

  // Render watchlist items with the same style as the search page
  function renderWatchlistItems() {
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
              onDelete={handleDelete}
              isOwner={isOwner}
            />
          );
        })}
      </div>
    );
  }

  if (loadingWatchlist) return <Loader />;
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
      {/* OVERLAY */}
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="text-white max-w-[1044px] mx-auto px-[10px] py-6 z-[9] relative">
        <h1 className="text-2xl font-semibold mb-4">{watchlist.title}</h1>
        {watchlist.description && (
          <p className="text-sm text-gray-300 mb-4">{watchlist.description}</p>
        )}

        {/* Search Bar */}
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
            {/* Search results dropdown */}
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
                      {/* Poster Thumbnail */}
                      <div className="relative w-[30px] h-[45px] flex-shrink-0">
                        <Image
                          src={posterUrl}
                          alt={displayTitle}
                          fill
                          className="object-cover rounded"
                        />
                      </div>
                      {/* Textual Info */}
                      <div className="flex flex-col ml-3 flex-1">
                        <span>{displayTitle}</span>
                        {displayYear && (
                          <span className="text-sm text-gray-400">
                            ({displayYear})
                          </span>
                        )}
                      </div>
                      {/* Plus Button */}
                      <button className="text-xl text-blue-400 hover:text-blue-200">
                        +
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Watchlist Items */}
        {renderWatchlistItems()}
      </div>
    </div>
  );
}
