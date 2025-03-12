export interface MediaRating {
  Source: string;
  Value: string;
}

export interface Upvotes {
  id: string;
  userId: string;
  watchlistId: string;
}

export interface WatchlistMedia {
  id: string;
  watchlistId: string;
  tmdbId: string;
  mediaType: string;
  title: string;
  posterPath: string;
  overview?: string | null;
  ratings?: MediaRating[];
  released?: string | null;
}

export interface Watchlist {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  lastUpdated?: string | null;
  mediaItems: WatchlistMedia[];
  upvotes: Upvotes[];
}
