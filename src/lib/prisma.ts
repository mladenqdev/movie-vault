import { PrismaClient } from "@prisma/client";
import { assertLocalEnvironment } from "../../scripts/local-env.cjs";

if (process.env.VERCEL_ENV !== "production") {
  assertLocalEnvironment(process.env);
}

/**
 * Prisma Client Singleton
 *
 * This module ensures that only one instance of PrismaClient is created
 * throughout the application lifecycle. This is crucial for:
 *
 * 1. Preventing connection pool exhaustion in serverless environments (Vercel)
 * 2. Avoiding memory leaks from multiple client instances
 * 3. Ensuring consistent database connections across the app
 *
 * In development, we store the client on globalThis to prevent
 * hot-reloading from creating new instances.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
