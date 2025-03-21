"use client";

import { useEffect } from "react";

interface VideoPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaType: string;
  imdbId: string;
}

const VideoPlayerModal = ({
  isOpen,
  onClose,
  mediaType,
  imdbId,
}: VideoPlayerModalProps) => {
  useEffect(() => {
    // Add event listener for ESC key
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keyup", handleEsc);
    return () => window.removeEventListener("keyup", handleEsc);
  }, [onClose]);

  if (!isOpen) return null;

  const baseUrl = "https://proxy.garageband.rocks/embed";
  // using a temporary proxy for https://vidsrc.xyz, to reduce amount of ads, at some point it will probably expire, will need to consider purchasing a custom domain as that seems to be the only way to use vidsrc ads-free play, per their website

  const videoUrl = `${baseUrl}/${
    mediaType === "movie" ? "movie" : "tv"
  }/${imdbId}`;

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-[100%] sm:w-[90%] aspect-video bg-black">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute -top-8 right-0 text-white text-2xl font-bold"
          aria-label="Close video player"
        >
          &times;
        </button>

        {/* Video Player */}
        <iframe
          className="w-full h-full"
          src={videoUrl}
          title="Video player"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
        />
      </div>
    </div>
  );
};

export default VideoPlayerModal;
