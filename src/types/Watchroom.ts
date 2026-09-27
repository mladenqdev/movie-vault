export interface WatchroomUser {
  id: string;
  username?: string | null;
  image?: string | null;
}

export interface WatchroomMember {
  id: string;
  watchroomId: string;
  userId: string;
  user: WatchroomUser;
  accepted: boolean;
  createdAt: string;
  lastSeenAt?: string | null;
  typingUntil?: string | null;
}

export interface WatchroomMessage {
  id: string;
  watchroomId: string;
  userId: string;
  user: WatchroomUser;
  // thread key (null = lobby chat, no movie playing)
  mediaType?: string | null;
  tmdbId?: string | null;
  content: string;
  createdAt: string;
}

export interface Watchroom {
  id: string;
  creatorId: string;
  creator: WatchroomUser;
  title: string;
  currentTmdbId?: string | null;
  currentMediaType?: string | null;
  currentImdbId?: string | null;
  currentTitle?: string | null;
  currentPosterPath?: string | null;
  currentSeason?: number | null;
  currentEpisode?: number | null;
  createdAt: string;
  updatedAt: string;
  members: WatchroomMember[];
}

/** GET /api/watchrooms/[watchroomId] response */
export interface WatchroomDetail extends Watchroom {
  // messages of the currently active chat thread, oldest first
  messages: WatchroomMessage[];
}

/** fields broadcast on the "room:update" event */
export type WatchroomCurrentMedia = Pick<
  Watchroom,
  | "currentTmdbId"
  | "currentMediaType"
  | "currentImdbId"
  | "currentTitle"
  | "currentPosterPath"
  | "currentSeason"
  | "currentEpisode"
>;
