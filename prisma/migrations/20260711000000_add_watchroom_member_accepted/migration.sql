-- Consent step for watchroom invites: added watchers start as "invited"
-- (accepted = false) and must join; the creator is always accepted.
ALTER TABLE "WatchroomMember" ADD COLUMN "accepted" BOOLEAN NOT NULL DEFAULT false;

-- existing members are already participating — treat them as accepted so the
-- new column doesn't retroactively turn them into pending invites
UPDATE "WatchroomMember" SET "accepted" = true;
