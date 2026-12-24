// Vitest global setup of the `database` project: one disposable, migrated
// Postgres for the run. TEST_DATABASE_URL names a local one; otherwise Docker
// starts one. DATABASE_URL is never used: it may point to Neon.
import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";
import { assertLocalDatabase } from "./assertLocalDatabase";
import { startPostgresContainer } from "./startPostgresContainer";

declare module "vitest" {
  interface ProvidedContext {
    /** Null where no database can be had; its tests are then skipped. */
    testDatabaseUrl: string | null;
  }
}

function applyMigrations(url: string): void {
  execFileSync("npx", ["--no-install", "prisma", "migrate", "deploy"], {
    // Both are set, so .env.local cannot supply another database.
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
    // A failure's output comes back inside the thrown error.
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

export default async function setup(project: TestProject) {
  const given = process.env.TEST_DATABASE_URL;
  if (given) assertLocalDatabase(given);
  const container = given ? null : await startPostgresContainer();
  const url = given || container?.url || null;

  if (!url) {
    const reason = "no TEST_DATABASE_URL, and Docker cannot start Postgres";
    if (process.env.CI) throw new Error(`Database tests cannot run: ${reason}`);
    console.warn(`\nSKIPPING the database tests: ${reason}. CI runs them.\n`);
  }
  project.provide("testDatabaseUrl", url);
  try {
    if (url) applyMigrations(url);
  } catch (error) {
    container?.stop();
    throw error;
  }
  return () => container?.stop();
}
