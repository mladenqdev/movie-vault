"use client";

import BaseModal from "./BaseModal";
import VidsrcPlayer from "./VidsrcPlayer";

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

        <VidsrcPlayer mediaType={mediaType} imdbId={imdbId} />
      </div>
    </BaseModal>
  );
};

export default VideoPlayerModal;
