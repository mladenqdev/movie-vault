import { createHmac } from "node:crypto";
import prisma from "@/lib/prisma";

export const REALTIME_TTL_SECONDS = 120;
export function realtimeEnabled() {
  return process.env.MOVIEVAULT_REALTIME === "1" && !!process.env.SUPABASE_JWT_SECRET && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function privateUserTopic(id: string, hashedPassword: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Missing NextAuth secret");
  const version = createHmac("sha256", secret).update(`realtime:${id}:${hashedPassword}`).digest("hex");
  return `mv:user:${id}:${version}`;
}

export async function issueRealtimeSession(userId: string) {
  if (!realtimeEnabled()) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, hashedPassword: true } });
  if (!user) return null;
  const topic = privateUserTopic(user.id, user.hashedPassword);
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({ sub: user.id, role: "movievault_realtime", aud: "authenticated", iat: now, exp: now + REALTIME_TTL_SECONDS, topic });
  const signature = createHmac("sha256", process.env.SUPABASE_JWT_SECRET!).update(`${header}.${payload}`).digest("base64url");
  return { token: `${header}.${payload}.${signature}`, topic, expiresAt: (now + REALTIME_TTL_SECONDS) * 1000 };
}

export type Invalidation = { resource: "notifications" } | { resource: "watchroom"; id: string };
export async function publishInvalidation(userIds: string[], payload: Invalidation) {
  if (!realtimeEnabled() || userIds.length === 0) return;
  try {
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(userIds)] } }, select: { id: true, hashedPassword: true } });
    // Password changes rotate the topic, so old sockets receive no new signals.
    for (let offset = 0; offset < users.length; offset += 100) {
      const messages = users.slice(offset, offset + 100).map(user => ({ topic: privateUserTopic(user.id, user.hashedPassword), event: "invalidate", payload, private: true }));
      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
        body: JSON.stringify({ messages }), signal: AbortSignal.timeout(3000), redirect: "error",
      });
      if (!response.ok) throw new Error("Realtime publish failed");
    }
  } catch { console.error("Realtime invalidation unavailable; clients recover over authenticated HTTP"); }
}
