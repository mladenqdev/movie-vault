export interface UserReview {
  id: string;
  userId: string;
  user: {
    id: string;
    username?: string | null;
    email?: string;
    // add any other user fields you need
  };
  mediaType: string;
  tmdbId: string;
  title: string;
  rating: number;
  content?: string;
  createdAt: string;
  updatedAt: string;
}
