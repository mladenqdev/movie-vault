export interface Upvotes {
  id: string;
  userId: string;
  reviewId: string;
}

export interface UserReview {
  id: string;
  userId: string;
  user: {
    id: string;
    username?: string | null;
    email?: string;
  };
  mediaType: string;
  tmdbId: string;
  title: string;
  rating: number;
  content?: string;
  upvotes: Upvotes[];
  createdAt: string;
  updatedAt: string;
}
