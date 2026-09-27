import { createHmac } from "node:crypto";
import { consumeBucket } from "@/lib/rateLimitStore";

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfter: number;
  status: 429 | 503;
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000000 || !Number.isInteger(windowMs) || windowMs < 1) throw new Error("Invalid rate limit policy");
  try {
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) throw new Error("Missing rate limit secret");
    // Never persist raw email addresses, user IDs or client IPs in this table.
    const bucketKey = createHmac("sha256", secret).update(`${limit}:${windowMs}:${key}`).digest("hex");
    const bucket = await consumeBucket(bucketKey, limit, windowMs);
    return { ok: bucket.count <= limit, remaining: Math.max(0, limit - bucket.count), retryAfter: bucket.count > limit ? bucket.retryAfter : 0, status: 429 };
  } catch {
    // Do not silently disable protection when the database/table is unavailable.
    return { ok: false, remaining: 0, retryAfter: 5, status: 503 };
  }
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/** Standard 429 JSON response with a Retry-After header. */
export function tooManyRequests(retryAfter: number, status: 429 | 503 = 429) {
  return new Response(
    JSON.stringify({
      error: status === 503 ? "Service temporarily unavailable. Please try again shortly." : "Too many requests. Please wait a moment and try again.",
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
      },
    }
  );
}
