import prisma from "@/lib/prisma";
import { publishInvalidation, realtimeEnabled } from "./realtimeServer";

export const userTopic = (userId: string) => `user:${userId}`;
export type WatchroomEvent = "room:update" | "room:deleted" | "message:new" | "member:added" | "member:removed" | "member:activity";

// Compatibility with notification callers; no caller-provided content is sent.
export async function broadcastToTopic(topic: string, event: string, payload: Record<string, unknown>) {
  void event; void payload;
  if (topic.startsWith("user:")) await publishInvalidation([topic.slice(5)], { resource: "notifications" });
}

export async function broadcastToWatchroom(watchroomId: string, event: WatchroomEvent, payload: Record<string, unknown>, formerMembers: string[] = []) {
  if (!realtimeEnabled()) return;
  try {
    const room = await prisma.watchroom.findUnique({ where: { id: watchroomId }, select: { creatorId: true, members: { where: { accepted: true }, select: { userId: true } } } });
    const recipients = room ? [room.creatorId, ...room.members.map(member => member.userId)] : [];
    // Explicitly tell a removed user to discard the stale room view.
    if (event === "member:removed" && typeof payload.userId === "string") recipients.push(payload.userId);
    await publishInvalidation([...recipients, ...formerMembers], { resource: "watchroom", id: watchroomId });
  } catch { console.error("Watchroom invalidation unavailable"); }
}
