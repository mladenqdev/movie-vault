export interface TMDBReview {
  id: string;
  author: string;
  content: string;
  title?: string;
  author_details?: {
    rating: number | null;
    name: string;
    username: string;
    avatar_path?: string;
  };
  created_at?: string;
  updated_at?: string;
  url?: string;
}
