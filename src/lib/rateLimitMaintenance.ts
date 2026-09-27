import { Prisma } from "@prisma/client";

/** Caller supplies the database. No route or scheduler runs this automatically. */
export async function pruneExpiredBuckets(db: Prisma.TransactionClient, batchSize = 500) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500) throw new Error("Invalid maintenance batch size");
  const deleted = await db.$queryRaw<Array<{ key: string }>>`
    WITH expired AS (
      SELECT "key" FROM "RateLimitBucket"
      WHERE "expiresAt" < statement_timestamp() - interval '7 days'
      ORDER BY "expiresAt", "key"
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    )
    DELETE FROM "RateLimitBucket" AS bucket USING expired
    WHERE bucket."key" = expired."key"
      AND bucket."expiresAt" < statement_timestamp() - interval '7 days'
    RETURNING bucket."key"
  `;
  return deleted.length;
}
