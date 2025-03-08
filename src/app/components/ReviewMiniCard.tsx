"use client";

import { useRouter } from "next/navigation";

import Image from "next/image";

import StarIcon from "./icons/StarIcon";
import { UserReview } from "@/types/UserReview";
import { MediaDetail } from "@/types/MediaDetail";

interface ReviewMiniCardProps {
  review: UserReview;
  mediaDetail: MediaDetail;
  onClick?: (review: UserReview) => void;
  showPoster?: boolean;
  showMovieInfo?: boolean;
}

const ReviewMiniCard = ({
  review,
  mediaDetail,
  onClick,
  showPoster = false,
  showMovieInfo = false,
}: ReviewMiniCardProps) => {
  const router = useRouter();

  const handleCardClick = () => {
    if (onClick) onClick(review);
  };

  const handlePosterClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    router.push(`/protected/${review.mediaType}/${review.tmdbId}`);
  };

  // basic fields
  const displayTitle =
    mediaDetail.title ||
    mediaDetail.name ||
    mediaDetail.original_title ||
    "Untitled";
  const releaseYear = mediaDetail.release_date
    ? mediaDetail.release_date.slice(0, 4)
    : mediaDetail.year;

  return (
    <div
      onClick={handleCardClick}
      className="
        flex items-center justify-between
        gap-2 sm:gap-4
        p-2 sm:p-4
        rounded-lg
        border border-gray-600
        bg-[rgba(68,68,68,0.9)]
        shadow-md
        overflow-hidden
        transition-transform
        duration-300
        hover:scale-[1.02]
        hover:shadow-xl
        cursor-pointer
      "
    >
      {/* Left side: Review Title + (optionally) Movie Info or Author */}
      <div>
        <h2 className="text-xl font-bold">{review.title}</h2>

        {showMovieInfo ? (
          <p className="mt-1 text-sm text-gray-300">
            {displayTitle}
            {releaseYear ? ` (${releaseYear})` : ""}
          </p>
        ) : (
          <p className="mt-1 text-sm text-gray-400">
            By {review.user?.username || review.user?.email || "Unknown"}
          </p>
        )}
      </div>

      {/* Right side: rating + optional poster */}
      <div className="flex items-center space-x-4">
        <div className="items-center justify-center space-x-1 hidden md:flex">
          {Array.from({ length: 10 }).map((_, index) => {
            const starValue = index + 1;
            const isSelected = starValue <= (review.rating || 0);
            return (
              <StarIcon
                key={starValue}
                filled={isSelected}
                className="w-5 h-5 text-white"
              />
            );
          })}
        </div>

        {review.rating && (
          <div className="items-center space-x-1 text-white px-1.5 py-0.5 cursor inline-flex  md:hidden">
            <StarIcon
              filled={review.rating > 0}
              className="w-4.5 h-4.5 text-white"
            />
            <span className="font-semibold">{review.rating}/10</span>
          </div>
        )}

        {showPoster && mediaDetail.poster_path && (
          <div onClick={handlePosterClick}>
            <Image
              src={`https://image.tmdb.org/t/p/w92/${mediaDetail.poster_path}`}
              alt={displayTitle}
              width={60}
              height={90}
              className="object-cover rounded border border-gray-600 transition-transform duration-300 hover:scale-[1.05] hover:shadow-xl"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default ReviewMiniCard;
