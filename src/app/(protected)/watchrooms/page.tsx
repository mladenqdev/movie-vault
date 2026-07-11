"use client";

// core
import { useState, FormEvent } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";

// types
import { Watchroom } from "@/types/Watchroom";

// contexts
import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

// components
import BaseModal from "@/app/components/BaseModal";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import Loader from "@/app/components/icons/Loader";
import WatchlistCardSkeleton from "@/app/components/skeletons/WatchlistCardSkeleton";

const MyWatchroomsPage = () => {
  const { user } = useUser();
  const {
    data: watchrooms = [],
    isLoading: loading,
    mutate: mutateWatchrooms,
  } = useSWR<Watchroom[]>("/api/watchrooms");

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<Watchroom | null>(null);

  const { showNotification } = useNotification();
  const router = useRouter();

  const handleCloseModal = () => {
    setShowModal(false);
    setTitle("");
  };

  // creates a new watchroom
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showNotification({ message: "Title is required", type: "error" });
      return;
    }
    setCreating(true);

    try {
      const res = await fetch("/api/watchrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) {
        throw new Error("Failed to create watchroom");
      }
      const newRoom: Watchroom = await res.json();
      await mutateWatchrooms((prev) => [newRoom, ...(prev ?? [])], {
        revalidate: false,
      });

      handleCloseModal();
      router.push(`/watchrooms/${newRoom.id}`);
    } catch (error) {
      console.error("Error creating watchroom:", error);
      showNotification({
        message: "Failed to create watchroom",
        type: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  // creator deletes the room; a joined member leaves it instead
  const handleDeleteOrLeave = async (room: Watchroom) => {
    const isCreator = room.creatorId === user?.id;
    setBusyRoomId(room.id);
    try {
      const url = isCreator
        ? `/api/watchrooms/${room.id}`
        : `/api/watchrooms/${room.id}/members/${user?.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Failed to remove watchroom");
      }
      await mutateWatchrooms((prev) => prev?.filter((w) => w.id !== room.id), {
        revalidate: false,
      });
    } catch (error) {
      console.error("Error deleting/leaving watchroom:", error);
      showNotification({
        message: isCreator ? "Failed to delete room" : "Failed to leave room",
        type: "error",
      });
    } finally {
      setBusyRoomId(null);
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
        {/* header row */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-xl sm:text-2xl font-semibold">My Watchrooms</h1>
          <button
            onClick={() => setShowModal(true)}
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
            Create New Watchroom
          </button>
        </div>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {[...Array(4)].map((_, i) => (
              <WatchlistCardSkeleton key={i} />
            ))}
          </div>
        )}

        {watchrooms.length === 0 && !loading ? (
          <p>
            You have no watchrooms yet. Create one and add watchers to watch
            together.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 justify-items-stretch">
            {watchrooms.map((room) => {
              const isCreator = room.creatorId === user?.id;
              return (
                <div
                  key={room.id}
                  onClick={() => router.push(`/watchrooms/${room.id}`)}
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
                  <div className="flex justify-between mb-2">
                    {/* left side: title & host */}
                    <div className="flex-1 min-w-0 mr-4">
                      <h2 className="text-lg font-bold mb-1 truncate">
                        {room.title}
                      </h2>
                      <p className="text-sm text-gray-300 truncate">
                        {isCreator
                          ? "Hosted by you"
                          : `Hosted by ${room.creator?.username || "Unknown"}`}
                      </p>
                    </div>
                    {/* right side: members & now playing */}
                    <div className="flex-shrink-0 ml-4 text-right">
                      <h2 className="text-lg font-bold mb-1 whitespace-nowrap">
                        {room.members.length}{" "}
                        {room.members.length === 1 ? "watcher" : "watchers"}
                      </h2>
                      <p className="text-sm text-gray-300 truncate max-w-[180px]">
                        {room.currentTitle
                          ? `▶ ${room.currentTitle}`
                          : "Nothing playing"}
                      </p>
                    </div>
                  </div>

                  {/* bottom center: delete / leave button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRoomToDelete(room);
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
                    {busyRoomId === room.id ? (
                      <Loader />
                    ) : isCreator ? (
                      "Delete"
                    ) : (
                      "Leave"
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* create new watchroom modal */}
        {showModal && (
          <BaseModal onClose={handleCloseModal} ariaLabel="Create new watchroom">
            <div
              style={{
                background: "linear-gradient(20deg, #333, #333 50%, #eee)",
              }}
              className="relative w-full max-w-md bg-gray-900 p-4 rounded shadow-lg"
            >
              <button
                onClick={handleCloseModal}
                className="absolute top-[-3px] right-2 text-gray-400 hover:text-gray-200 text-2xl"
              >
                &times;
              </button>
              <h2 className="text-xl font-bold mb-4">Create New Watchroom</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block mb-1">Title</label>
                  <input
                    style={{ outlineColor: "black" }}
                    type="text"
                    className="w-full p-2 bg-gray-800/50 text-white rounded"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Watchroom Title"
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
          </BaseModal>
        )}

        {/* delete / leave confirmation */}
        {roomToDelete && (
          <ConfirmDialog
            message={
              roomToDelete.creatorId === user?.id
                ? "This will permanently delete the watchroom and its chat history."
                : "You will leave this watchroom. The creator can add you again later."
            }
            confirmLabel={
              roomToDelete.creatorId === user?.id ? "Delete" : "Leave"
            }
            loading={busyRoomId === roomToDelete.id}
            onConfirm={async () => {
              await handleDeleteOrLeave(roomToDelete);
              setRoomToDelete(null);
            }}
            onCancel={() => setRoomToDelete(null)}
          />
        )}
      </div>
    </div>
  );
};

export default MyWatchroomsPage;
