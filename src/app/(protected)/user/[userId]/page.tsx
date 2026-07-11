"use client";

import useSWR from "swr";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import { useUser } from "@/contexts/UserContext";
import Loader from "@/app/components/icons/Loader";

interface ProfileReview {
  id: string;
  mediaType: string;
  tmdbId: string;
  title: string;
  createdAt: string;
}

interface ProfileWatchlist {
  id: string;
  title: string;
  description: string | null;
  _count: { mediaItems: number; upvotes: number };
}

interface ProfileResponse {
  user: {
    id: string;
    username: string | null;
    image: string | null;
    createdAt: string;
  };
  reviews: ProfileReview[];
  watchlists: ProfileWatchlist[];
}

const UserProfilePage = () => {
  const { userId } = useParams() as { userId: string };
  const { user: currentUser } = useUser();

  const { data, error, isLoading } = useSWR<ProfileResponse>(
    userId ? `/api/user/${userId}` : null
  );

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white flex items-center justify-center">
        <p>User not found.</p>
      </div>
    );
  }

  const { user, reviews, watchlists } = data;
  const isSelf = currentUser?.id === user.id;
  const displayName = user.username || "User";
  const joined = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
  });

  return (
    <div
      style={{ backgroundImage: "url('/images/search-cover.jpg')" }}
      className="min-h-[calc(100vh-71.5px)] text-white pb-8 pt-0 bg-cover bg-center relative"
    >
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="text-white max-w-[1044px] mx-auto px-[10px] py-8 z-[9] relative">
        {/* profile header */}
        <div className="flex items-center gap-4 mb-8">
          <Image
            src={user.image || "/images/default-profile-image.svg"}
            alt={displayName}
            width={72}
            height={72}
            className="w-[72px] h-[72px] rounded-full object-cover"
          />
          <div>
            <h1 className="text-2xl font-semibold">
              {displayName}
              {isSelf && <span className="text-gray-400 text-lg"> (you)</span>}
            </h1>
            <p className="text-sm text-gray-300">Joined {joined}</p>
            <p className="text-sm text-gray-400">
              {reviews.length} {reviews.length === 1 ? "review" : "reviews"} ·{" "}
              {watchlists.length}{" "}
              {watchlists.length === 1 ? "watchlist" : "watchlists"}
            </p>
          </div>
        </div>

        {/* watchlists */}
        <section className="mb-8">
          <h2 className="text-xl font-semibold mb-3">Watchlists</h2>
          {watchlists.length === 0 ? (
            <p className="text-gray-400">No watchlists yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {watchlists.map((wl) => (
                <Link
                  key={wl.id}
                  href={`/watchlists/${wl.id}`}
                  className="block p-4 bg-[rgba(68,68,68,0.85)] rounded shadow-md hover:opacity-100 opacity-90 transition-all hover:scale-[1.01]"
                >
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold truncate">{wl.title}</h3>
                      {wl.description && (
                        <p className="text-sm text-gray-300 line-clamp-2">
                          {wl.description}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0 text-sm text-gray-300">
                      <div>{wl._count.mediaItems} items</div>
                      <div>{wl._count.upvotes} upvotes</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* reviews */}
        <section>
          <h2 className="text-xl font-semibold mb-3">Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-gray-400">No reviews yet.</p>
          ) : (
            <div className="space-y-2">
              {reviews.map((r) => (
                <Link
                  key={r.id}
                  href={`/${r.mediaType}/${r.tmdbId}/reviews`}
                  className="flex items-center justify-between p-3 bg-[rgba(68,68,68,0.85)] rounded hover:opacity-100 opacity-90 transition-opacity"
                >
                  <span className="truncate">{r.title}</span>
                  <span className="text-xs text-gray-400 uppercase ml-3 flex-shrink-0">
                    {r.mediaType}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default UserProfilePage;
