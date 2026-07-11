-- Enable Row Level Security on the watchroom tables.
--
-- Prisma migrations do not enable RLS, so these tables were reachable through
-- Supabase PostgREST/Realtime with the public anon key, bypassing the
-- membership checks in the API routes. Mirror the existing protected tables
-- (User, DiscussionMessage, MediaReview): enable RLS with no policies, so the
-- anon/authenticated roles get nothing, while the app keeps full access because
-- it connects through Prisma with DATABASE_URL (a role that bypasses RLS).
--
-- The watchroom realtime layer is unaffected: it uses broadcast + presence
-- channels (not postgres_changes on these tables), and all data reads go
-- through Prisma-backed API routes.

ALTER TABLE "Watchroom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WatchroomMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WatchroomMessage" ENABLE ROW LEVEL SECURITY;
