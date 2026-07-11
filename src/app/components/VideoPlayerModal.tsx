"use client";

import { useMemo, useState } from "react";
import BaseModal from "./BaseModal";
import VidsrcPlayer from "./VidsrcPlayer";

interface SeasonInfo {
  season_number: number;
  episode_count: number;
  name?: string;
}

interface VideoPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaType: string;
  imdbId: string;
  seasons?: SeasonInfo[];
}

const VideoPlayerModal = ({
  isOpen,
  onClose,
  mediaType,
  imdbId,
  seasons,
}: VideoPlayerModalProps) => {
  const isTv = mediaType !== "movie";

  // real seasons only (drop season 0 "Specials"), sorted
  const realSeasons = useMemo(
    () =>
      (seasons || [])
        .filter((s) => s.season_number >= 1 && s.episode_count > 0)
        .sort((a, b) => a.season_number - b.season_number),
    [seasons]
  );

  const [season, setSeason] = useState(
    () => realSeasons[0]?.season_number ?? 1
  );
  const [episode, setEpisode] = useState(1);

  const selectedSeason = realSeasons.find((s) => s.season_number === season);
  const episodeCount = selectedSeason?.episode_count ?? 0;

  if (!isOpen) return null;

  const showSelectors = isTv && realSeasons.length > 0;

  return (
    <BaseModal
      onClose={onClose}
      backdropClassName="bg-black/80 p-4"
      ariaLabel="Video player"
    >
      <div className="relative w-[100%] sm:w-[90%]">
        {/* close btn */}
        <button
          onClick={onClose}
          className="absolute -top-8 right-0 text-white text-2xl font-bold"
          aria-label="Close video player"
        >
          &times;
        </button>

        {/* season / episode selectors for TV */}
        {showSelectors && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <label className="text-sm text-white">
              Season{" "}
              <select
                value={season}
                onChange={(e) => {
                  setSeason(Number(e.target.value));
                  setEpisode(1);
                }}
                className="bg-gray-700 text-white rounded px-2 py-1 focus:outline-none"
              >
                {realSeasons.map((s) => (
                  <option key={s.season_number} value={s.season_number}>
                    {s.name || `Season ${s.season_number}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-white">
              Episode{" "}
              <select
                value={episode}
                onChange={(e) => setEpisode(Number(e.target.value))}
                className="bg-gray-700 text-white rounded px-2 py-1 focus:outline-none"
              >
                {Array.from({ length: episodeCount }, (_, i) => i + 1).map(
                  (ep) => (
                    <option key={ep} value={ep}>
                      Episode {ep}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>
        )}

        <div className="relative w-full aspect-video bg-black">
          <VidsrcPlayer
            mediaType={mediaType}
            imdbId={imdbId}
            season={showSelectors ? season : undefined}
            episode={showSelectors ? episode : undefined}
          />
        </div>
      </div>
    </BaseModal>
  );
};

export default VideoPlayerModal;
