"use client";

import { useEffect, useState, FormEvent } from "react";
import { createPortal } from "react-dom";
import Loader from "@/app/components/icons/Loader";
import { Watchlist } from "@/types/Watchlist";
import { useNotification } from "@/contexts/NotificationContext";

interface AddToWatchlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaType: string;
  tmdbId: string;
  title: string;
  posterPath: string;
  overview: string;
  released?: string;
  ratings?: Array<{
    Source: string;
    Value: string;
  }>;
}

const WatchlistSkeleton = () => (
  <div className="space-y-2">
    {[1, 2].map((i) => (
      <div
        key={i}
        className="p-3 bg-gray-900/50 rounded-lg animate-pulse flex items-center"
      >
        <div className="h-4 bg-gray-700/50 rounded w-3/4"></div>
      </div>
    ))}
  </div>
);

export default function AddToWatchlistModal({
  isOpen,
  onClose,
  mediaType,
  tmdbId,
  title,
  posterPath,
  overview,
  released,
  ratings,
}: AddToWatchlistModalProps) {
  const { showNotification } = useNotification();
  const [loadingWatchlists, setLoadingWatchlists] = useState<boolean>(false);
  const [userWatchlists, setUserWatchlists] = useState<Watchlist[]>([]);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>("");
  const [newDescription, setNewDescription] = useState<string>("");
  const [creating, setCreating] = useState<boolean>(false);
  const [addingToWatchlistId, setAddingToWatchlistId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // fetch user's watchlists when the modal opens.
  useEffect(() => {
    if (isOpen) {
      async function fetchUserWatchlists() {
        setLoadingWatchlists(true);
        try {
          const res = await fetch("/api/watchlists");
          if (!res.ok) {
            throw new Error("Failed to fetch watchlists");
          }
          const data: Watchlist[] = await res.json();
          setUserWatchlists(data);
        } catch (error) {
          console.error(error);
        } finally {
          setLoadingWatchlists(false);
        }
      }
      fetchUserWatchlists();
    }
  }, [isOpen]);

  // function to add the current media to a watchlist
  async function handleAddToWatchlist(watchlistId: string) {
    setAddingToWatchlistId(watchlistId);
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
          released,
          ratings,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to add media to watchlist");
      }
      showNotification({
        message: "Media successfully added to watchlist!",
        type: "success",
      });
      onClose();
    } catch (error) {
      console.error("Error adding to watchlist:", error);
      showNotification({
        message:
          error instanceof Error
            ? error.message
            : "Failed to add media to watchlist",
        type: "error",
      });
    } finally {
      setAddingToWatchlistId(null);
    }
  }

  // creates a new watchlist and adds the media to it
  async function handleCreateWatchlist(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) {
      alert("Title is required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/watchlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, description: newDescription }),
      });
      if (!res.ok) {
        throw new Error("Failed to create watchlist");
      }
      const created = await res.json();
      // ensure mediaItems is present
      if (!("mediaItems" in created)) {
        created.mediaItems = [];
      }
      // add media to the newly created watchlist
      await handleAddToWatchlist(created.id);
      onClose();
    } catch (error) {
      console.error("Error creating watchlist:", error);
    } finally {
      setCreating(false);
    }
  }

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 bg-black bg-opacity-70 z-[60] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        style={{ background: "linear-gradient(20deg, #333, #333 50%, #eee)" }}
        className="relative w-full max-w-md p-6 rounded-lg shadow-lg max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-[-3px] right-[8px] text-gray-400 hover:text-gray-200 text-2xl"
        >
          &times;
        </button>
        <h2 className="text-2xl font-semibold mb-6 text-white">
          Add to Watchlist
        </h2>

        {loadingWatchlists ? (
          <WatchlistSkeleton />
        ) : (
          <>
            {/* existing watchlists */}
            {userWatchlists.length > 0 && !showCreateForm ? (
              <div className="flex-col">
                <ul className="space-y-2">
                  {userWatchlists.map((wl) => (
                    <li
                      key={wl.id}
                      className="p-3 bg-gray-900/50 rounded-lg hover:bg-gray-700 cursor-pointer text-white transition-colors duration-200 flex items-center justify-between"
                      onClick={() => handleAddToWatchlist(wl.id)}
                    >
                      <span>{wl.title}</span>
                      {addingToWatchlistId === wl.id && <Loader />}
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <button
                    onClick={() => setShowCreateForm(true)}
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
                          w-full
                          flex
                          justify-center
                          items-center
                    "
                  >
                    Create a new Watchlist
                  </button>
                </div>
              </div>
            ) : (
              <>
                {userWatchlists.length === 0 && !showCreateForm && (
                  <div className="flex flex-col items-center gap-4 text-white">
                    <p>You have no watchlists.</p>
                    <button
                      onClick={() => setShowCreateForm(true)}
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
                          w-full
                          flex
                          justify-center
                          items-center
                      "
                    >
                      Create a Watchlist
                    </button>
                  </div>
                )}
                {showCreateForm && (
                  <form onSubmit={handleCreateWatchlist} className="space-y-4">
                    <div>
                      <label className="block mb-2 text-sm font-medium text-white">
                        Title
                      </label>
                      <input
                        style={{ outlineColor: "black" }}
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full p-2.5 bg-gray-800/50 text-white rounded-lg border border-gray-700 focus:ring-1 focus:ring-gray-600 focus:border-gray-600"
                        placeholder="Watchlist Title"
                        required
                      />
                    </div>
                    <div>
                      <label className="block mb-2 text-sm font-medium text-white">
                        Description (optional)
                      </label>
                      <textarea
                        style={{ outlineColor: "black" }}
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        className="w-full p-2.5 bg-gray-800/50 text-white rounded-lg border border-gray-700 focus:ring-1 focus:ring-gray-600 focus:border-gray-600"
                        placeholder="Watchlist Description"
                        rows={3}
                      />
                    </div>
                    <div className="flex justify-between">
                      <button
                        type="submit"
                        disabled={creating || !newTitle?.length}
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
                          disabled:bg-gray-200
                          disabled:text-black 
                          min-w-[190px]
                          flex
                          justify-center
                          items-center
                        "
                      >
                        {creating ? <Loader /> : "Create and add Media"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="
                         text-white hover:underline focus:outline-none rounded px-2
                          ml-4
                        "
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
