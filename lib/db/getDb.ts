import { PrismaPg } from "@prisma/adapter-pg";
import { readDatabaseEnv } from "@/lib/config/readDatabaseEnv";
import { PrismaClient } from "./generated/client";

const CONNECT_TIMEOUT_MS = 5000;
const QUERY_TIMEOUT_MS = 5000;

const store = globalThis as unknown as { db?: PrismaClient };

/**
 * One client per server instance, created on first use so that a build needs no
 * database. Kept on `globalThis` to survive hot reloads in development.
 */
export function getDb(): PrismaClient {
  store.db ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: readDatabaseEnv().DATABASE_URL,
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
      // Limits every query of the app; migrations use the Prisma CLI, not this.
      // Only `pipeline` makes pg close a connection that timed out: without it,
      // one in a transaction goes back to the pool with the transaction open.
      query_timeout: QUERY_TIMEOUT_MS,
      pipeline: true,
    }),
  });
  return store.db;
}
