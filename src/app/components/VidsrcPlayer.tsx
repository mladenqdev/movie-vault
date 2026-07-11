"use client";

interface VidsrcPlayerProps {
  mediaType: string;
  imdbId: string;
  season?: number;
  episode?: number;
  className?: string;
}

const baseUrl = "https://vidsrc-embed.ru/embed";
// was using proxy https://movie-vault-proxy.mldnq.com/embed, to reduce amount of ads, expires on 22.03.2026
// but now it seems the regular url is working fine ads-wise

/** the bare vidsrc iframe — used by VideoPlayerModal and the watchroom page */
const VidsrcPlayer = ({
  mediaType,
  imdbId,
  season,
  episode,
  className,
}: VidsrcPlayerProps) => {
  // for TV, vidsrc supports /embed/tv/{imdbId}/{season}/{episode};
  // fall back to the show root when no episode is selected
  const videoUrl =
    mediaType === "movie"
      ? `${baseUrl}/movie/${imdbId}`
      : season && episode
      ? `${baseUrl}/tv/${imdbId}/${season}/${episode}`
      : `${baseUrl}/tv/${imdbId}`;

  return (
    <iframe
      className={className || "w-full h-full"}
      src={videoUrl}
      title="Video player"
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      // NOTE: do not add a sandbox attribute here — the embed detects it and
      // refuses to play ("This media is unavailable at the moment")
      allowFullScreen
      // referrerPolicy="origin"
    />
  );
};

export default VidsrcPlayer;
