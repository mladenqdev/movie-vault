"use client";

import { useState, useEffect } from "react";
import { TMDBReview } from "@/types/TMDBReview";
import ExternalReviewCard from "./ExternalReviewCard";
import ExternalReviewCardSkeleton from "./skeletons/ExternalReviewCardSkeleton";

interface ExternalReviewsProps {
  media: string;
  id: string;
  onReviewClick: (review: TMDBReview) => void;
}

const ExternalReviews = ({
  media,
  id,
  onReviewClick,
}: ExternalReviewsProps) => {
  const [reviews, setReviews] = useState<TMDBReview[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch external reviews
  useEffect(() => {
    async function fetchExternalReviews() {
      try {
        const res = await fetch(`/api/media/${media}/${id}/external-reviews`);
        if (!res.ok) throw new Error("Failed to fetch external reviews");
        const data = await res.json();
        setReviews(data.results);
      } catch (error) {
        console.error("Error fetching external reviews:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchExternalReviews();
  }, [media, id]);

  return (
    <div>
      <h2 className="text-2xl text-center font-semibold mb-4">
        External Reviews
      </h2>
      <div className="space-y-4 pr-4 max-h-[1004px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent hover:scrollbar-thumb-gray-500">
        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, index) => (
              <ExternalReviewCardSkeleton key={index} />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-gray-400">No external reviews available.</p>
        ) : (
          reviews.map((review) => (
            <ExternalReviewCard
              key={review.id}
              author={review.author}
              content={review.content}
              rating={review.author_details?.rating ?? null}
              onClick={() => onReviewClick(review)}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default ExternalReviews;
