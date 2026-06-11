"use client";

import BaseModal from "./BaseModal";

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
  if (!isOpen) return null;

  const baseUrl = "https://vidsrc-embed.ru/embed";
  // was using proxy https://movie-vault-proxy.mldnq.com/embed, to reduce amount of ads, expires on 22.03.2026
  // but now it seems the regular url is working fine ads-wise

  const videoUrl = `${baseUrl}/${
    mediaType === "movie" ? "movie" : "tv"
  }/${imdbId}`;

  return (
    <BaseModal
      onClose={onClose}
      backdropClassName="bg-black/80 p-4"
      ariaLabel="Video player"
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
    </BaseModal>
  );
};

export default VideoPlayerModal;
