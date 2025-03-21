import React from "react";
import StarIcon from "./icons/StarIcon";

interface ExternalReviewCardProps {
  author: string;
  content: string;
  rating: number | null;
  onClick: () => void;
}

const ExternalReviewCard = ({
  author,
  content,
  rating,
  onClick,
}: ExternalReviewCardProps) => {
  // Truncate content to roughly 2 lines (assuming average line is ~100 chars)
  const truncatedContent =
    content.length > 200 ? content.substring(0, 200) + "..." : content;

  return (
    <div
      onClick={onClick}
      className="
        relative
        p-4 rounded-lg
        border border-gray-600
        bg-[rgba(68,68,68,0.9)]
        cursor-pointer
        hover:bg-[rgba(78,78,78,0.9)]
        transition-colors
        duration-200
      "
    >
      {/* Rating - Top Right */}
      <div className="absolute top-4 right-4 flex items-center space-x-1 text-white">
        {rating === null ? (
          <span className="text-gray-400">Unrated</span>
        ) : (
          <>
            <StarIcon filled={true} className="w-4 h-4" />
            <span className="text-sm font-semibold">{rating}/10</span>
          </>
        )}
      </div>

      {/* Author */}
      <h3 className="text-sm text-gray-400 mb-2">by {author}</h3>

      {/* Content */}
      <p className="text-lg text-white line-clamp-2">{truncatedContent}</p>
    </div>
  );
};

export default ExternalReviewCard;
