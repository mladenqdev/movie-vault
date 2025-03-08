// src/app/components/ReviewModal.tsx
"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import Loader from "./icons/Loader";
import MediaRating from "./MediaRating";
import { reviewSchema, ReviewFormData } from "@/lib/validation/reviewSchema";

import "react-quill-new/dist/quill.snow.css";
// dynamically import ReactQuill so it only loads on the client
const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });

interface ReviewModalProps {
  mediaTitle: string;
  releaseYear?: string;
  mediaType: string;
  tmdbId: string;
  onClose: () => void;
  onSave: (reviewData: { title: string; content: string }) => void;
  initialReview?: {
    title: string;
    content: string;
  };
  initialRating?: number;
  callbackFunc?: () => void;
}

export default function ReviewModal({
  mediaTitle,
  releaseYear,
  mediaType,
  tmdbId,
  onClose,
  onSave,
  initialReview,
  initialRating = 0,
  callbackFunc,
}: ReviewModalProps) {
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty, isValid },
  } = useForm<ReviewFormData>({
    resolver: yupResolver(reviewSchema),
    defaultValues: {
      reviewTitle: initialReview?.title || "",
      reviewContent: initialReview?.content || "",
    },
  });

  async function handleSave(data: ReviewFormData) {
    setSaving(true);
    await onSave({
      title: data.reviewTitle,
      content: data.reviewContent,
    });
    setSaving(false);
  }

  function stopPropagation(e: React.MouseEvent) {
    e.stopPropagation();
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
      onClick={onClose}
    >
      <div
        onClick={stopPropagation}
        style={{ background: "linear-gradient(20deg, #333, #333 50%, #eee)" }}
        className="
          relative w-full max-w-2xl 
          bg-gray-900 text-white
          p-6 rounded-lg shadow-lg
        "
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-2xl text-gray-400 hover:text-gray-200"
          aria-label="Close"
        >
          &times;
        </button>

        {/* Header: Media Title */}
        <div className="mb-6 border-b border-gray-700 pb-3">
          <h2 className="text-xl font-bold">
            {mediaTitle} {releaseYear ? `(${releaseYear})` : ""}
          </h2>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit(handleSave)}
          className="flex flex-col space-y-4"
        >
          {/* Review Title */}
          <div>
            <label className="block mb-1 font-semibold">Title</label>
            <input
              type="text"
              className="w-full p-2 bg-gray-500 text-white rounded"
              placeholder="Enter a review title"
              {...register("reviewTitle")}
              style={{ outlineColor: "black" }}
            />
            {errors.reviewTitle && (
              <p className="text-red-600 text-sm mt-1">
                {errors.reviewTitle.message}
              </p>
            )}
          </div>

          {/* Review Content */}
          <div>
            <label className="block mb-1 font-semibold">Content</label>
            <Controller
              name="reviewContent"
              control={control}
              render={({ field }) => (
                <ReactQuill
                  {...field}
                  theme="snow"
                  placeholder="Write your review here..."
                  modules={{
                    toolbar: [
                      ["bold", "italic", "underline", "strike"],
                      [{ list: "ordered" }, { list: "bullet" }],
                      ["clean"],
                    ],
                  }}
                />
              )}
            />
            {errors.reviewContent && (
              <p className="text-red-600 text-sm mt-1">
                {errors.reviewContent.message}
              </p>
            )}
          </div>

          {/* Rating Section */}
          <div>
            <MediaRating
              mediaType={mediaType}
              tmdbId={tmdbId}
              initialRating={initialRating}
              callbackFunc={callbackFunc}
            />
          </div>

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!isDirty || !isValid || saving}
              className={`flex
                  justify-center
                  rounded-full 
                  w-full
                bg-gray-200 text-black px-4 py-2 hover:bg-gray-600 hover:text-white transition-colors
                ${
                  !isDirty || !isValid || saving
                    ? "opacity-50 cursor-not-allowed"
                    : ""
                }
              `}
            >
              {saving ? <Loader /> : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
