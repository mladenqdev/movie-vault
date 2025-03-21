"use client";

import { useState, useEffect } from "react";

import StarIcon from "./icons/StarIcon";
import Loader from "./icons/Loader";

interface MediaRatingProps {
  mediaType: string;
  tmdbId: string;
  initialRating?: number;
  isAvgRating?: boolean;
  callbackFunc?: () => void; // Add this line
}

const MediaRating = ({
  mediaType,
  tmdbId,
  isAvgRating = false,
  initialRating = 0,
  callbackFunc,
}: MediaRatingProps) => {
  const [userRating, setUserRating] = useState<number>(initialRating);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    setUserRating(initialRating);
  }, [initialRating]);

  const handleOpenModal = () => {
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
  };

  if (isAvgRating) {
    // Format the rating: if it's a whole number show as is, otherwise show one decimal
    const formattedRating = Number.isInteger(userRating)
      ? userRating.toString()
      : userRating.toFixed(1);

    return (
      <div className="inline-flex flex-col items-center">
        <div className="text-sm uppercase tracking-wide">Avg. User Rating</div>

        <div className="inline-flex items-center space-x-1 text-white px-1.5 py-0.5 cursor">
          <StarIcon
            filled={userRating > 0}
            className="w-4.5 h-4.5 text-white"
          />
          <span className="font-semibold">{formattedRating}/10</span>
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center">
      <div className="text-sm uppercase tracking-wide">Your Rating</div>

      {userRating > 0 ? (
        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center space-x-1 text-white px-1.5 py-0.5 border border-transparent transition-colors 
    duration-300 hover:border-white rounded"
        >
          <StarIcon
            filled={userRating > 0}
            className="w-4.5 h-4.5 text-white"
          />
          <span className="font-semibold">{userRating}/10</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center space-x-1 text-text-white px-1.5 py-0.5 border border-transparent transition-colors 
    duration-300 hover:border-white rounded"
        >
          <StarIcon
            filled={userRating > 0}
            className="w-4.5 h-4.5 text-white"
          />
          <span className="font-semibold">Rate</span>
        </button>
      )}

      {showModal && (
        <RateModal
          mediaType={mediaType}
          tmdbId={tmdbId}
          currentRating={userRating}
          onClose={handleCloseModal}
          onRatingSaved={(newRating) => {
            setUserRating(newRating);
            setShowModal(false);
          }}
          callbackFunc={callbackFunc}
        />
      )}
    </div>
  );
};

export default MediaRating;

const RateModal = ({
  mediaType,
  tmdbId,
  currentRating,
  onClose,
  onRatingSaved,
  callbackFunc,
}: {
  mediaType: string;
  tmdbId: string;
  currentRating: number;
  onClose: () => void;
  onRatingSaved: (rating: number) => void;
  callbackFunc?: () => void;
}) => {
  const [selectedRating, setSelectedRating] = useState(currentRating || 0);
  const [loading, setLoading] = useState(false);

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation();

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType,
          tmdbId,
          rating: selectedRating,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save rating");
      }
      onRatingSaved(selectedRating);
      callbackFunc?.();
    } catch (error) {
      console.error("Rating submit error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      {/* Modal Content */}
      <div
        style={{ background: "linear-gradient(20deg, #333, #333 50%, #eee)" }}
        className="relative w-full max-w-sm bg-gray-800 rounded-lg p-6"
        onClick={stopPropagation}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-[0px] right-[10px] text-gray-400 hover:text-white text-[20px]"
        >
          &times;
        </button>

        <div className="flex flex-col items-center">
          <div className="relative w-16 h-16 text-blue-500 mb-1 bottom-[8px]">
            <StarIcon filled className="w-16 h-16 text-white" />
            <div className="absolute inset-0 flex items-center justify-center text-black text-lg font-bold">
              {selectedRating > 0 ? selectedRating : "?"}
            </div>
          </div>
        </div>

        {/* 10 stars row */}
        <div className="flex items-center justify-center space-x-1 mb-6">
          {Array.from({ length: 10 }).map((_, index) => {
            const starValue = index + 1;
            const isSelected = starValue <= selectedRating;
            return (
              <button
                key={starValue}
                type="button"
                onClick={() => setSelectedRating(starValue)}
                className="focus:outline-none"
              >
                <StarIcon
                  filled={isSelected}
                  className={`w-6 h-6 ${
                    isSelected ? "text-blue-400" : "text-gray-500"
                  } hover:text-gray-500 transition-colors text-white`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={selectedRating < 1 || loading}
          className={`
                  flex
                  justify-center
                  rounded-full 
                  w-full
                  px-3 
                  py-1.5 
                  hover:bg-[#444] 
                  hover:text-white 
                  transition-colors 
                  duration-300 
                  ease-in-out
                  ${
                    selectedRating < 1 || loading
                      ? "opacity-50 cursor-not-allowed bg-[#444] text-white "
                      : "bg-gray-200 text-black "
                  }
                `}
        >
          {loading ? <Loader /> : "Rate"}
        </button>
      </div>
    </div>
  );
};
