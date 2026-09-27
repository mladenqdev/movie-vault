import { WatchlistMedia } from "@/types/Watchlist";
import { MediaDetail } from "@/types/MediaDetail";

/**
 * Convert a WatchlistMedia item into a SearchResult-like shape
 * so it can be used with components expecting SearchResult.
 */
export function watchlistToMediaDetail(item: WatchlistMedia): MediaDetail {
  return {
    id: item.tmdbId,
    watchlistItemId: item.id,
    tmdbId: item.tmdbId,
    media_type: item.mediaType as "movie" | "tv", // "movie" or "tv"
    title: item.title,
    release_date: item.released || "",
    overview: item.overview || "",
    poster_path: item.posterPath
      ? extractPosterPath(item.posterPath)
      : undefined,
    ratings: item.ratings || [],
  };
}

function extractPosterPath(fullUrl: string): string {
  // if it's already a local path, do nothing
  if (!fullUrl.startsWith("http")) return fullUrl;

  const index = fullUrl.indexOf("/w500/");
  if (index !== -1) {
    return fullUrl.substring(index + "/w500".length);
  }
  // fallback
  return fullUrl;
}
