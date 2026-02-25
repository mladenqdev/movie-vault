"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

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
    // add event listener for ESC key
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keyup", handleEsc);
    return () => window.removeEventListener("keyup", handleEsc);
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const baseUrl = "https://vidsrc-embed.ru/embed";
  // was using proxy https://movie-vault-proxy.mldnq.com/embed, to reduce amount of ads, expires on 22.03.2026
  // but now it seems the regular url is working fine ads-wise

  const videoUrl = `${baseUrl}/${
    mediaType === "movie" ? "movie" : "tv"
  }/${imdbId}`;

  return createPortal(
    <div
      className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-[100%] sm:w-[90%] aspect-video bg-black">
        {/* close btn */}
        <button
          onClick={onClose}
          className="absolute -top-8 right-0 text-white text-2xl font-bold"
          aria-label="Close video player"
        >
          &times;
        </button>

        <iframe
          className="w-full h-full"
          src={videoUrl}
          title="Video player"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          // referrerPolicy="origin"
        />
      </div>
    </div>,
    document.body
  );
};

export default VideoPlayerModal;
