/**
 * Server-side Supabase Realtime broadcast (over REST, no websocket needed).
 *
 * Used by watchroom API routes to push events to everyone subscribed to a
 * room's channel. Sending from the server keeps the cost at a single
 * function invocation per action: the write and the fan-out happen in one
 * request, and no client ever has to fetch anything in response to an event.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const watchroomTopic = (watchroomId: string) =>
  `watchroom:${watchroomId}`;

/** per-user channel for notifications and other direct pushes */
export const userTopic = (userId: string) => `user:${userId}`;

export type WatchroomEvent =
  | "room:update"
  | "room:deleted"
  | "message:new"
  | "member:added"
  | "member:removed";

/** low-level: fire a broadcast event on an arbitrary topic (server -> clients) */
export async function broadcastToTopic(
  topic: string,
  event: string,
  payload: Record<string, unknown>
) {
  try {
    const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        messages: [{ topic, event, payload, private: false }],
      }),
    });

    if (!res.ok) {
      console.error(
        `Broadcast failed (${topic}/${event}):`,
        res.status,
        await res.text()
      );
    }
  } catch (error) {
    // a failed broadcast should never fail the API request itself —
    // clients recover the state on their next page load
    console.error(`Broadcast error (${topic}/${event}):`, error);
  }
}

export function broadcastToWatchroom(
  watchroomId: string,
  event: WatchroomEvent,
  payload: Record<string, unknown>
) {
  return broadcastToTopic(watchroomTopic(watchroomId), event, payload);
}
