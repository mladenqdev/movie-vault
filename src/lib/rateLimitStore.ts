import prisma from "@/lib/prisma";

export async function consumeBucket(key: string, limit: number, windowMs: number) {
  // One atomic upsert across all instances. Database time defines the window.
  const rows = await prisma.$queryRaw<Array<{ count: number; retryAfter: number }>>`
    INSERT INTO "RateLimitBucket" ("key", "count", "expiresAt")
    VALUES (${key}, 1, statement_timestamp() + ${windowMs} * interval '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."expiresAt" <= statement_timestamp()
        THEN 1 ELSE LEAST("RateLimitBucket"."count" + 1, ${limit + 1}) END,
      "expiresAt" = CASE WHEN "RateLimitBucket"."expiresAt" <= statement_timestamp()
        THEN statement_timestamp() + ${windowMs} * interval '1 millisecond'
        ELSE "RateLimitBucket"."expiresAt" END
    RETURNING "count",
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("expiresAt" - statement_timestamp()))))::integer AS "retryAfter"
  `;
  if (rows.length !== 1) throw new Error("Rate limit storage unavailable");
  return rows[0];
}
