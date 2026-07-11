"use client";

// core
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

// types
import { UserReview } from "@/types/UserReview";
import { MediaDetail } from "@/types/MediaDetail";

// contexts
import { useUser } from "@/contexts/UserContext";

// components
import ReadOnlyReviewModal from "@/app/components/ReadOnlyReviewModal";
import ReviewMiniCard from "@/app/components/ReviewMiniCard";
import ReviewsPageSkeleton from "@/app/components/skeletons/ReviewsPageSkeleton";
import Loader from "@/app/components/icons/Loader";

const ReviewsPage = () => {
  const { media, id } = useParams() as { media: string; id: string };
  const { user } = useUser();

  const PAGE_SIZE = 10;
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [mediaDetail, setMediaDetail] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedReview, setSelectedReview] = useState<UserReview | null>(null);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);

  // fetch Media Detail + first page of reviews
  useEffect(() => {
    const fetchData = async () => {
      try {
        // fetch media detail
        const mediaRes = await fetch(`/api/media/${media}/${id}`);
        if (!mediaRes.ok) throw new Error("Failed to fetch media detail");
        const mediaJson = await mediaRes.json();

        // fetch first page of reviews
        const reviewsRes = await fetch(
          `/api/reviews?mediaType=${media}&tmdbId=${id}&page=1&pageSize=${PAGE_SIZE}`
        );
        if (!reviewsRes.ok) throw new Error("Failed to fetch reviews");
        const reviewsJson = await reviewsRes.json();

        setMediaDetail(mediaJson);
        setReviews(reviewsJson.reviews);
        setHasMore(reviewsJson.hasMore);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [media, id]);

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/reviews?mediaType=${media}&tmdbId=${id}&page=${nextPage}&pageSize=${PAGE_SIZE}`
      );
      if (!res.ok) throw new Error("Failed to load more reviews");
      const data = await res.json();
      setReviews((prev) => [...prev, ...data.reviews]);
      setHasMore(data.hasMore);
      setPage(nextPage);
    } catch (error) {
      console.error("Error loading more reviews:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setLoadingReviewId(reviewId);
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
    } finally {
      setLoadingReviewId(null);
    }
  };

  const handleUpvote = async (reviewId: string) => {
    setLoadingReviewId(reviewId);
    try {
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
            // only update if current user hasn't upvoted yet.
            if (!rev.upvotes.some((upvote) => upvote.userId === user?.id)) {
              return {
                ...rev,
                // add a new temp upvote object for the current user.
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
      setLoadingReviewId(null);
    }
  };

  if (loading) return <ReviewsPageSkeleton isMyReviews={false} />;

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
      {/* overlay */}
      <div className="absolute inset-0 bg-black opacity-80" />

      <div className="max-w-[1044px] mx-auto px-[10px] py-6 relative z-10 opacity-90">
        {/* top section: movie/tv name, year, poster that links back */}
        <div className="flex flex-col md:flex-row items-center md:justify-between mb-6">
          <h1 className="text-2xl font-semibold text-center md:text-left">
            {displayTitle}
            {releaseYear ? ` (${releaseYear})` : ""} - Reviews
          </h1>

          {/* poster */}
          <Link
            href={`/${media}/${id}`}
            className="mt-[15px] md:mt-0 block"
          >
            <Image
              src={posterUrl}
              alt={displayTitle}
              width={60}
              height={90}
              className="object-cover rounded border border-gray-600"
            />
          </Link>
        </div>

        {/* reviews List */}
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
                  loadingReviewId={loadingReviewId}
                />
              );
            })}

            {hasMore && (
              <div className="flex justify-center pt-2">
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
          </div>
        )}

        {/* read-only review modal */}
        {selectedReview && (
          <ReadOnlyReviewModal
            userReview={selectedReview}
            onClose={() => setSelectedReview(null)}
          />
        )}
      </div>
    </div>
  );
};

export default ReviewsPage;
