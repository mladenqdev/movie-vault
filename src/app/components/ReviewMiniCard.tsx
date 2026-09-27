"use client";

import Image from "next/image";
import StarIcon from "./icons/StarIcon";
import Loader from "./icons/Loader";
import { UserReview } from "@/types/UserReview";
import { MediaDetail } from "@/types/MediaDetail";
import { useUser } from "@/contexts/UserContext";
import Link from "next/link";

interface ReviewMiniCardProps {
  review: UserReview;
  mediaDetail: MediaDetail;
  onClick?: (review: UserReview) => void;
  showPoster?: boolean;
  showMovieInfo?: boolean;
  onDelete: (reviewId: string) => void;
  isOwner?: boolean;
  onUpvote?: (reviewId: string) => void;
  loadingReviewId?: string | null;
}

const ReviewMiniCard = ({
  review,
  mediaDetail,
  onClick,
  showPoster = false,
  showMovieInfo = false,
  onDelete,
  isOwner,
  onUpvote,
  loadingReviewId,
}: ReviewMiniCardProps) => {
  const { user } = useUser();

  const handleCardClick = () => {
    if (onClick) onClick(review);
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

  const isUpvoted = review.upvotes.some((upvote) => upvote.userId === user?.id);
  const upvoteText = isUpvoted ? "Upvoted" : "Upvote";

  function handleDeleteClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    onDelete(review.id);
  }

  return (
    <div
      onClick={handleCardClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `Read review: ${review.title}` : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault(); handleCardClick();
        }
      }}
      className="
        flex items-center justify-between
        gap-2 sm:gap-4
        p-2 sm:p-4
        rounded-lg
        border border-gray-600
        bg-[rgba(68,68,68,0.9)]
        shadow-md
        transition-transform
        duration-300
        hover:scale-[1.02]
        hover:shadow-xl
        cursor-pointer
        relative
      "
    >
      {isOwner && (
        <button
          onClick={handleDeleteClick}
          className="
            absolute
            bottom-[-16px]
            sm:bottom-[-17px]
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
            z-10
            border
            border-white
            min-w-[58px]
            h-[30px]
            flex
            justify-center
            items-center
          "
        >
          {loadingReviewId === review?.id ? <Loader /> : "Delete"}
        </button>
      )}

      {!isOwner && onUpvote && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUpvote(review?.id);
          }}
          className={`
            absolute
            bottom-[-16px]
            sm:bottom-[-17px]
            left-1/2
            -translate-x-1/2
            ${isUpvoted ? "bg-blue-500" : "bg-black"}
            ${isUpvoted ? "pointer-events-none" : "pointer-events-auto"}
            text-white
            text-[12px]
            sm:text-sm
            rounded
            px-1
            py-0.5
            sm:px-2
            sm:py-1
            min-w-[62px]
            hover:bg-blue-500
            z-10
            border
            border-white
            flex
            justify-center
          `}
        >
          {loadingReviewId === review?.id ? <Loader /> : upvoteText}
        </button>
      )}

      {/* left side: review title + (optionally) movie info or author */}
      <div>
        <h2 className="text-xl font-bold">{review.title}</h2>

        {showMovieInfo ? (
          <p className="mt-1 text-sm text-gray-300">
            {displayTitle}
            {releaseYear ? ` (${releaseYear})` : ""}
          </p>
        ) : (
          <p className="mt-1 text-sm text-gray-400">
            By{" "}
            {review.user?.id ? (
              <Link
                href={`/user/${review.user.id}`}
                onClick={(e) => e.stopPropagation()}
                className="hover:text-white hover:underline"
              >
                {review.user?.username || "Unknown"}
              </Link>
            ) : (
              review.user?.username || "Unknown"
            )}
          </p>
        )}
      </div>

      {/* right side: rating + optional poster */}
      <div className="flex items-center space-x-4">
        <div className="flex flex-col items-end space-y-1">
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
            <div className="items-center space-x-1 text-white px-1.5 py-0.5 cursor inline-flex md:hidden">
              <StarIcon
                filled={review.rating > 0}
                className="w-4.5 h-4.5 text-white"
              />
              <span className="font-semibold">{review.rating}/10</span>
            </div>
          )}

          {/* add upvote count */}
          <div className="text-sm text-gray-300">
            {review?.upvotes?.length || 0}{" "}
            {review?.upvotes?.length === 1 ? "upvote" : "upvotes"}
          </div>
        </div>

        {showPoster && mediaDetail.poster_path && (
          <Link
            href={`/${review.mediaType}/${review.tmdbId}`}
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={`https://image.tmdb.org/t/p/w92/${mediaDetail.poster_path}`}
              alt={displayTitle}
              width={60}
              height={90}
              className="object-cover rounded border border-gray-600 transition-transform duration-300 hover:scale-[1.05] hover:shadow-xl"
            />
          </Link>
        )}
      </div>
    </div>
  );
};

export default ReviewMiniCard;
