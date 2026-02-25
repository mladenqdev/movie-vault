"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { UserReview } from "@/types/UserReview";
import { TMDBReview } from "@/types/TMDBReview";

interface ReadOnlyReviewModalProps {
  userReview?: UserReview;
  externalReview?: TMDBReview;
  onClose: () => void;
}

const ReadOnlyReviewModal = ({
  userReview,
  externalReview,
  onClose,
}: ReadOnlyReviewModalProps) => {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation();

  // Use either user review or external review
  const review = userReview || externalReview;
  if (!review) return null;

  // Get author based on review type
  const author = userReview
    ? userReview.user?.username || userReview.user?.email || "Unknown"
    : externalReview?.author || "Unknown";

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        style={{ background: "linear-gradient(20deg, #333, #333 70%, #eee)" }}
        className="relative w-full max-w-xl text-white rounded-lg border border-gray-500 max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onClick={stopPropagation}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-1 right-3 text-gray-400 hover:text-gray-200 text-2xl"
        >
          &times;
        </button>

        <div className="px-4 py-3">
          {userReview && (
            <div className="mb-6">
              <h2 className="text-xl font-bold">{userReview.title}</h2>
            </div>
          )}

          <div className={`${!userReview ? "pt-6" : ""}`}>
            <div className="max-h-[500px] overflow-auto mb-[5px]">
              <p
                className="mb-6 px-3 py-3"
                dangerouslySetInnerHTML={{ __html: review.content || "" }}
              />
            </div>
            <p className="text-sm text-gray-400">By {author}</p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ReadOnlyReviewModal;
