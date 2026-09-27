import { WatchroomMessage } from "@/types/Watchroom";

export function mergeMessages(current: WatchroomMessage[], incoming: WatchroomMessage[]) {
  const merged = new Map(current.map(message => [message.id, message]));
  for (const message of incoming) merged.set(message.id, message);
  return [...merged.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export async function recoverMessages(
  watchroomId: string, thread: string, last: Pick<WatchroomMessage, "id" | "createdAt">,
  onPage: (messages: WatchroomMessage[]) => void, signal: AbortSignal,
) {
  let cursor = last;
  while (!signal.aborted) {
    const params = new URLSearchParams({ thread, after: cursor.createdAt, afterId: cursor.id });
    const response = await fetch(`/api/watchrooms/${watchroomId}/messages?${params}`, { signal });
    if (!response.ok) throw new Error(response.status === 409 ? "Room thread changed" : "Message recovery failed");
    const page = await response.json();
    if (signal.aborted) return;
    if (page.thread !== thread || !Array.isArray(page.messages)) throw new Error("Unexpected message thread");
    if (page.messages.length === 0) return;
    const next = page.messages[page.messages.length - 1] as WatchroomMessage;
    if (next.id === cursor.id) throw new Error("Message cursor did not advance");
    onPage(page.messages);
    cursor = next;
    if (!page.hasMore) return;
  }
}
