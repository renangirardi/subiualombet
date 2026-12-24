import { describe, expect, it } from "vitest";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "./getDb";

describe.skipIf(!testDatabaseUrl)("getDb query time limit", () => {
  useTestDatabase();

  it("fails a query left unanswered, and drops its open transaction", async () => {
    // Longer than two limits, so a queued ROLLBACK cannot get through either.
    const hung = getDb().$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT pg_sleep(12)::text`;
      },
      { timeout: 20_000 },
    );
    await expect(hung).rejects.toThrow("Query read timeout");

    // Inside a transaction left open, `now()` would stay at its start.
    const [next] = await getDb().$queryRaw<{ open: boolean }[]>`
      SELECT now() <> statement_timestamp() AS open`;
    expect(next.open).toBe(false);
  }, 20_000);
});
