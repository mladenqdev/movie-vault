import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { issueRealtimeSession } from "@/lib/realtimeServer";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`realtime-token:${session.user.id}`, 30, 60000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
  const credentials = await issueRealtimeSession(session.user.id);
  if (!credentials) return NextResponse.json({ error: "Realtime unavailable" }, { status: 503 });
  return NextResponse.json(credentials, { headers: { "Cache-Control": "private, no-store" } });
}
