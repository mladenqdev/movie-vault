-- Track which TV season/episode the room is currently watching, so the
-- host can pick an episode and it plays for everyone (null for movies).
ALTER TABLE "Watchroom" ADD COLUMN "currentSeason" INTEGER;
ALTER TABLE "Watchroom" ADD COLUMN "currentEpisode" INTEGER;
