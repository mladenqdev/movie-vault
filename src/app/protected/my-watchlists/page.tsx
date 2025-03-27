"use client";

// core
import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

// types
import { Watchlist } from "@/types/Watchlist";

// components
import Loader from "@/app/components/icons/Loader";
import WatchlistCardSkeleton from "@/app/components/skeletons/WatchlistCardSkeleton";

const MyWatchlistsPage = () => {
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // form fields for new watchlist
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingWatchlistId, setDeletingWatchlistId] = useState<string | null>(
    null
  );

  const router = useRouter();

  useEffect(() => {
    const fetchWatchlists = async () => {
      setLoading(true);
      const res = await fetch("/api/watchlists");
      if (res.ok) {
        const data: Watchlist[] = await res.json();
        setWatchlists(data);
      } else {
        console.error("Failed to fetch watchlists");
      }
      setLoading(false);
    };
    fetchWatchlists();
  }, []);

  const handleOpenModal = () => {
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setTitle("");
    setDescription("");
  };

  // creates new watchlist
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("Title is required");
      return;
    }
    setCreating(true);

    try {
      const res = await fetch("/api/watchlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      });
      if (!res.ok) {
        throw new Error("Failed to create watchlist");
      }
      const newWatchlist = await res.json();
      // update local state: append the new watchlist to the existing array
      if (!("mediaItems" in newWatchlist)) {
        newWatchlist.mediaItems = [];
      }
      setWatchlists((prev) => [...prev, newWatchlist]);

      handleCloseModal();
      // navigate to the newly created watchlist
      router.push(`/protected/watchlists/${newWatchlist.id}`);
    } catch (error) {
      console.error("Error creating watchlist:", error);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteWatchlist = async (watchlistId: string) => {
    setDeletingWatchlistId(watchlistId);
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
    } finally {
      setDeletingWatchlistId(null);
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
        {/* header row: title on left, buttons on right */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-xl sm:text-2xl font-semibold">
            Personal Watchlists
          </h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={handleOpenModal}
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
                text-[12px]
                sm:text-[18px]
              "
            >
              Create New Watchlist
            </button>
            <Link
              href="/protected/watchlists"
              className="
                text-gray-200 
                hover:text-white 
                flex 
                items-center 
                px-4
                py-1.5
                text-lg
                border
                border-transparent
                hover:border-white
                rounded
                transition-all
                duration-300
                ease-in-out
                text-[14px]
                sm:text-[18px]
              "
            >
              All User Watchlists
              <span className="ml-1">→</span>
            </Link>
          </div>
        </div>
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {[...Array(4)].map((_, i) => (
              <WatchlistCardSkeleton key={i} />
            ))}
          </div>
        )}
        {/* if no watchlists */}
        {watchlists.length === 0 && !loading ? (
          <p>You have no watchlists yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {watchlists.map((watchlist) => (
              <div
                key={watchlist.id}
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
                {/* top row: left (title + desc), right (items + upvotes) */}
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
                      {watchlist.mediaItems.length === 1 ? "item" : "items"}
                    </h2>
                    <p className="text-sm text-gray-300 whitespace-nowrap">
                      {watchlist?.upvotes?.length}{" "}
                      {watchlist?.upvotes?.length === 1 ? "upvote" : "upvotes"}
                    </p>
                  </div>
                </div>

                {/* bottom center: delete button */}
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
                        min-w-[58px]
                        flex
                        justify-center
                        items-center
                        h-[30px]
                        "
                >
                  {deletingWatchlistId === watchlist.id ? <Loader /> : "Delete"}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* create new watchlist modal */}
        {showModal && (
          <div
            className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4"
            onClick={handleCloseModal}
          >
            <div
              style={{
                background: "linear-gradient(20deg, #333, #333 50%, #eee)",
              }}
              className="relative w-full max-w-md bg-gray-900 p-4 rounded shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={handleCloseModal}
                className="absolute top-[-3px] right-2 text-gray-400 hover:text-gray-200 text-2xl"
              >
                &times;
              </button>
              <h2 className="text-xl font-bold mb-4">Create New Watchlist</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block mb-1">Title</label>
                  <input
                    style={{ outlineColor: "black" }}
                    type="text"
                    className="w-full p-2 bg-gray-800/50 text-white rounded"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Watchlist Title"
                  />
                </div>
                <div>
                  <label className="block mb-1">Description (optional)</label>
                  <textarea
                    style={{ outlineColor: "black" }}
                    className="w-full p-2 bg-gray-800/50 text-white rounded"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Watchlist Description"
                  />
                </div>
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
                    disabled:cursor-not-allowed
                    disabled:bg-gray-200
                    disabled:text-black 
                    min-w-[80px]
                    flex
                    justify-center
                  "
                  disabled={creating || !title?.length}
                >
                  {creating ? <Loader /> : "Create"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyWatchlistsPage;
