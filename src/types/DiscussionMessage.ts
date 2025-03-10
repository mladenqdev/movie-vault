export interface DiscussionMessage {
  id: string;
  userId: string;
  user: {
    id: string;
    username?: string | null;
    email?: string;
    image?: string;
  };
  mediaType: string;
  tmdbId: string;
  content: string;
  edited: boolean;
  createdAt: string;
  updatedAt: string;
}
