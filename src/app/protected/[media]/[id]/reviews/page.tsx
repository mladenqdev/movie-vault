"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import Loader from "@/app/components/icons/Loader";

import { useUser } from "@/contexts/UserContext";

import { UserReview } from "@/types/UserReview";
import { MediaDetail } from "@/types/MediaDetail";

import ReviewMiniCard from "@/app/components/ReviewMiniCard";

export default function ReviewsPage() {
  const { media, id } = useParams() as { media: string; id: string };
  const router = useRouter();
  const { user } = useUser();

  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [mediaDetail, setMediaDetail] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedReview, setSelectedReview] = useState<UserReview | null>(null);
  const [upvotingReviewId, setUpvotingReviewId] = useState<string | null>(null);

  // fetch Media Detail + Reviews
  useEffect(() => {
    async function fetchData() {
      try {
        // fetch media detail
        const mediaRes = await fetch(`/api/media/${media}/${id}`);
        if (!mediaRes.ok) throw new Error("Failed to fetch media detail");
        const mediaJson = await mediaRes.json();

        // fetch reviews
        const reviewsRes = await fetch(
          `/api/reviews?mediaType=${media}&tmdbId=${id}`
        );
        if (!reviewsRes.ok) throw new Error("Failed to fetch reviews");
        const reviewsJson = await reviewsRes.json();

        setMediaDetail(mediaJson);
        setReviews(reviewsJson);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [media, id]);

  async function handleDeleteReview(reviewId: string) {
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Failed to delete review");
      }
      // remove from local state
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      console.error("Error deleting review:", err);
    }
  }

  async function handleUpvote(reviewId: string) {
    setUpvotingReviewId(reviewId);
    try {
      // 1) Call the upvote endpoint
      const res = await fetch(`/api/upvotes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetType: "review",
          targetId: reviewId,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to upvote review");
      }

      setReviews((prev) =>
        prev.map((rev) => {
          if (rev.id === reviewId) {
            // Only update if current user hasn't upvoted yet.
            if (!rev.upvotes.some((upvote) => upvote.userId === user?.id)) {
              return {
                ...rev,
                // Add a new upvote object for the current user.
                upvotes: [
                  ...rev.upvotes,
                  { id: "temp", userId: user?.id || "", reviewId: rev.id },
                ],
              };
            }
          }
          return rev;
        })
      );
    } catch (error) {
      console.error("Error upvoting watchlist:", error);
    } finally {
      setUpvotingReviewId(null);
    }
  }

  if (loading) return <Loader />;

  if (!mediaDetail) {
    return <p className="text-white">Media not found.</p>;
  }

  // basic fields
  const displayTitle =
    mediaDetail.title ||
    mediaDetail.name ||
    mediaDetail.original_title ||
    "Untitled";

  const releaseYear = mediaDetail.release_date
    ? mediaDetail.release_date.slice(0, 4)
    : mediaDetail.year;
  const posterUrl = mediaDetail.poster_path
    ? `https://image.tmdb.org/t/p/w500/${mediaDetail.poster_path}`
    : "/images/no-poster.png";
  const backdropUrl = mediaDetail.backdrop_path
    ? `https://image.tmdb.org/t/p/original/${mediaDetail.backdrop_path}`
    : "/images/search-cover.jpg";

  return (
    <div
      style={{
        backgroundImage: `url(${backdropUrl})`,
      }}
      className="text-whitepy-8 min-h-[calc(100vh-71.5px)] bg-cover bg-center relative"
    >
      {/* OVERLAY */}
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="max-w-[1044px] mx-auto px-[10px] py-6 relative z-10 opacity-90">
        {/* Top section: movie/tv name, year, poster that links back */}
        <div className="flex flex-col md:flex-row items-center md:justify-between mb-6">
          <h1 className="text-2xl font-semibold text-center md:text-left">
            {displayTitle}
            {releaseYear ? ` (${releaseYear})` : ""} - Reviews
          </h1>

          {/* Poster */}
          <div
            className="cursor-pointer mt-[15px] md:mt-0"
            onClick={() => router.push(`/protected/${media}/${id}`)}
          >
            <Image
              src={posterUrl}
              alt={displayTitle}
              width={60}
              height={90}
              className="object-cover rounded border border-gray-600"
            />
          </div>
        </div>

        {/* Reviews List */}
        {reviews.length === 0 ? (
          <p>No reviews found.</p>
        ) : (
          <div className="space-y-6">
            {reviews.map((review) => {
              const isOwner = review.userId === user?.id;

              return (
                <ReviewMiniCard
                  key={review.id}
                  review={review}
                  mediaDetail={mediaDetail}
                  onClick={(review) => setSelectedReview(review)}
                  onDelete={handleDeleteReview}
                  isOwner={isOwner}
                  onUpvote={handleUpvote}
                  upvotingReviewId={upvotingReviewId}
                />
              );
            })}
          </div>
        )}

        {/* Read-Only Review Modal */}
        {selectedReview && (
          <ReadOnlyReviewModal
            userReview={selectedReview}
            onClose={() => setSelectedReview(null)}
          />
        )}
      </div>
    </div>
  );
}

const ReadOnlyReviewModal = ({
  userReview,
  onClose,
}: {
  userReview: UserReview;
  onClose: () => void;
}) => {
  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        style={{ background: "linear-gradient(20deg, #333, #333 70%, #eee)" }}
        className="relative w-full max-w-xl text-white px-4 py-3 rounded-lg border border-gray-500"
        onClick={stopPropagation}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-0 right-[10px] text-gray-400 hover:text-gray-200 text-2xl"
        >
          &times;
        </button>

        <h2 className="text-xl font-bold mb-6">{userReview.title}</h2>
        <p
          className="mb-6 max-h-[500px] overflow-auto px-3 py-3"
          dangerouslySetInnerHTML={{ __html: userReview.content || "" }}
        />
        <p className="text-sm text-gray-400">
          By {userReview.user?.username || userReview.user?.email || "Unknown"}
        </p>
      </div>
    </div>
  );
};
