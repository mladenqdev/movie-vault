"use client";

import { useEffect, useState, FormEvent } from "react";
import Loader from "@/app/components/icons/Loader";
import { Watchlist } from "@/types/Watchlist";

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
  const [loadingWatchlists, setLoadingWatchlists] = useState<boolean>(false);
  const [userWatchlists, setUserWatchlists] = useState<Watchlist[]>([]);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>("");
  const [newDescription, setNewDescription] = useState<string>("");
  const [creating, setCreating] = useState<boolean>(false);
  const [adding, setAdding] = useState<boolean>(false);

  // Fetch user's watchlists when the modal opens.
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

  // Function to add the current media to a watchlist.
  async function handleAddToWatchlist(watchlistId: string) {
    setAdding(true);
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
        throw new Error("Failed to add media to watchlist");
      }
      // Optionally, you could update global state or show a toast here.
      onClose();
    } catch (error) {
      console.error("Error adding to watchlist:", error);
    } finally {
      setAdding(false);
    }
  }

  // Function to create a new watchlist and add the media to it.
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
      // Ensure mediaItems is present
      if (!("mediaItems" in created)) {
        created.mediaItems = [];
      }
      // Add media to the newly created watchlist.
      await handleAddToWatchlist(created.id);
      onClose();
    } catch (error) {
      console.error("Error creating watchlist:", error);
    } finally {
      setCreating(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-gray-900 p-4 rounded shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-gray-400 hover:text-gray-200 text-2xl"
        >
          &times;
        </button>
        <h2 className="text-xl font-bold mb-4 text-white">Add to Watchlist</h2>

        {loadingWatchlists ? (
          <Loader />
        ) : (
          <>
            {/* If there are existing watchlists and the create form is not showing */}
            {userWatchlists.length > 0 && !showCreateForm ? (
              <>
                <ul className="space-y-2">
                  {userWatchlists.map((wl) => (
                    <li
                      key={wl.id}
                      className="p-2 bg-gray-800 rounded hover:bg-gray-700 cursor-pointer text-white"
                      onClick={() => handleAddToWatchlist(wl.id)}
                    >
                      {wl.title}
                    </li>
                  ))}
                </ul>
                <div className="mt-4">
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
                      w-full
                      text-center
                    "
                  >
                    Create a new Watchlist
                  </button>
                </div>
              </>
            ) : (
              <>
                {userWatchlists.length === 0 && !showCreateForm && (
                  <div className="mb-4 text-white">
                    You have no watchlists.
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
                        ml-2
                      "
                    >
                      Create a Watchlist
                    </button>
                  </div>
                )}
                {showCreateForm && (
                  <form onSubmit={handleCreateWatchlist} className="space-y-4">
                    <div>
                      <label className="block mb-1 text-white">Title</label>
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full p-2 bg-gray-700 text-white rounded"
                        placeholder="Watchlist Title"
                        required
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-white">
                        Description (optional)
                      </label>
                      <textarea
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        className="w-full p-2 bg-gray-700 text-white rounded"
                        placeholder="Watchlist Description"
                      />
                    </div>
                    <div className="flex justify-between">
                      <button
                        type="submit"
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
                          disabled:hover:bg-gray-200
                          disabled:hover:text-black
                          mr-4
                        "
                        disabled={creating}
                      >
                        {creating || adding ? <Loader /> : "Create and Add"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="text-gray-400 hover:underline"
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
    </div>
  );
}
