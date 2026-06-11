// src/app/my-reviews/page.tsx
"use client";

// core
import { useEffect, useState } from "react";
import useSWR from "swr";

// types
import { UserReview } from "@/types/UserReview";
import { MediaDetail } from "@/types/MediaDetail";

// contexts
import { useUser } from "@/contexts/UserContext";

// components
import ConfirmDialog from "@/app/components/ConfirmDialog";
import ReviewMiniCard from "@/app/components/ReviewMiniCard";
import ReviewModal from "@/app/components/ReviewModal";
import ReviewsPageSkeleton from "@/app/components/skeletons/ReviewsPageSkeleton";

// store { review, mediaDetail } together
interface ReviewWithMedia {
  review: UserReview;
  media: MediaDetail | null;
}

const MyReviewsPage = () => {
  const { user } = useUser();

  const {
    data: reviews = [],
    isLoading: loading,
    mutate: mutateReviews,
  } = useSWR<UserReview[]>("/api/reviews");

  const [reviewsWithMedia, setReviewsWithMedia] = useState<ReviewWithMedia[]>(
    []
  );
  const [selectedReview, setSelectedReview] = useState<UserReview | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaDetail | null>(null);
  const [initialMediaFetch, setInitialMediaFetch] = useState(false);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [reviewToDelete, setReviewToDelete] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");

  // fetch the media detail for a single review
  const fetchMediaDetail = async (
    mediaType: string,
    tmdbId: string
  ): Promise<MediaDetail | null> => {
    try {
      const res = await fetch(`/api/media/${mediaType}/${tmdbId}`);
      if (!res.ok) throw new Error("Failed to fetch media detail");
      return await res.json();
    } catch (error) {
      console.error("Error fetching media detail:", error);
      return null;
    }
  };

  // fetch media details for reviews
  useEffect(() => {
    if (reviews.length > 0) {
      if (initialMediaFetch) {
        // merge updated reviews with existing media details
        setReviewsWithMedia((prev) =>
          reviews.map((rev) => {
            const existing = prev.find((item) => item.review.id === rev.id);
            return { review: rev, media: existing ? existing.media : null };
          })
        );
      } else {
        // initial fetch: call the API for each media detail
        const populateReviewsWithMedia = async () => {
          const array = await Promise.all(
            reviews.map(async (rev) => {
              const md = await fetchMediaDetail(rev.mediaType, rev.tmdbId);
              return { review: rev, media: md };
            })
          );
          setReviewsWithMedia(array);
          setInitialMediaFetch(true);
        };
        populateReviewsWithMedia();
      }
    }
  }, [initialMediaFetch, reviews]);

  const handleReviewSave = async (reviewData: {
    title: string;
    content: string;
  }) => {
    if (!selectedReview) return;
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: selectedReview.mediaType,
          tmdbId: selectedReview.tmdbId,
          title: reviewData.title,
          content: reviewData.content,
        }),
      });
      if (!res.ok) throw new Error("Failed to save review");

      // refetch user reviews
      await mutateReviews();
      setSelectedReview(null);
      setSelectedMedia(null);
    } catch (error) {
      console.error("Error saving review:", error);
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
      // remove from the cached list without refetching
      await mutateReviews((prev) => prev?.filter((r) => r.id !== reviewId), {
        revalidate: false,
      });
    } catch (err) {
      console.error("Error deleting review:", err);
    } finally {
      setLoadingReviewId(null);
    }
  };

  const shouldShowSkeleton =
    loading || (reviews.length > 0 && reviewsWithMedia.length < reviews.length);

  const filteredReviews = reviewsWithMedia.filter(({ review, media }) => {
    if (!searchTerm.trim()) return true;

    const mediaTitle = media?.title || media?.name || media?.original_title;

    const lowerSearch = searchTerm.toLowerCase();
    const reviewTitleMatch = review.title.toLowerCase().includes(lowerSearch);
    const mediaTitleMatch =
      mediaTitle?.toLowerCase().includes(lowerSearch) ?? false;
    return reviewTitleMatch || mediaTitleMatch;
  });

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
        <div className="flex items-center justify-between  mb-8">
          <h1 className="text-2xl font-semibold">My Reviews</h1>
          {reviewsWithMedia?.length > 10 && (
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search reviews..."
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
        {filteredReviews.length === 0 && !shouldShowSkeleton ? (
          <p>No reviews found.</p>
        ) : (
          <div className="space-y-6">
            {shouldShowSkeleton ? (
              <ReviewsPageSkeleton isMyReviews={true} />
            ) : (
              filteredReviews.map(({ review, media }) => {
                const isOwner = review.userId === user?.id;

                return (
                  <ReviewMiniCard
                    key={review.id}
                    review={review}
                    mediaDetail={
                      media || ({ title: "Untitled" } as MediaDetail)
                    }
                    onClick={() => {
                      setSelectedReview(review);
                      setSelectedMedia(media);
                    }}
                    showPoster={true}
                    showMovieInfo={true}
                    onDelete={(reviewId) => setReviewToDelete(reviewId)}
                    isOwner={isOwner}
                    loadingReviewId={loadingReviewId}
                  />
                );
              })
            )}
          </div>
        )}

        {selectedReview && (
          <ReviewModal
            mediaTitle={selectedMedia?.title || ""}
            releaseYear={
              selectedMedia?.release_date
                ? selectedMedia.release_date.slice(0, 4)
                : selectedMedia?.year
            }
            mediaType={selectedReview.mediaType}
            tmdbId={selectedReview.tmdbId}
            onClose={() => {
              setSelectedReview(null);
              setSelectedMedia(null);
            }}
            onSave={handleReviewSave}
            initialReview={{
              title: selectedReview.title,
              content: selectedReview.content ?? "",
            }}
            initialRating={selectedReview.rating}
            callbackFunc={() => mutateReviews()}
          />
        )}

        {/* delete confirmation */}
        {reviewToDelete && (
          <ConfirmDialog
            message="This will permanently delete your review."
            loading={loadingReviewId === reviewToDelete}
            onConfirm={async () => {
              await handleDeleteReview(reviewToDelete);
              setReviewToDelete(null);
            }}
            onCancel={() => setReviewToDelete(null)}
          />
        )}
      </div>
    </div>
  );
};

export default MyReviewsPage;
