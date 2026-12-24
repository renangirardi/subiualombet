import { PrismaPg } from "@prisma/adapter-pg";
import { readDatabaseEnv } from "@/lib/config/readDatabaseEnv";
import { PrismaClient } from "./generated/client";

const CONNECT_TIMEOUT_MS = 5000;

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
    }),
  });
  return store.db;
}
