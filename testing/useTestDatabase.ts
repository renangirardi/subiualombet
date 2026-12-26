// For `*.db.test.ts` files:
//   describe.skipIf(!testDatabaseUrl)("...", () => { useTestDatabase(); ... });
import { afterAll, afterEach, beforeEach, inject, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { assertLocalDatabase } from "./assertLocalDatabase";

export const testDatabaseUrl = inject("testDatabaseUrl");

/** Points the app at the disposable database, emptied before each test. */
export function useTestDatabase(): void {
  beforeEach(async () => {
    assertLocalDatabase(testDatabaseUrl ?? "");
    vi.stubEnv("DATABASE_URL", testDatabaseUrl!);
    // Captains, then picks, then seasons: each keeps the rows below it from being
    // deleted.
    await getDb().seasonPlayer.updateMany({ data: { captainPickId: null } });
    await getDb().pick.deleteMany();
    await getDb().season.deleteMany();
    await getDb().user.deleteMany();
    await getDb().famousName.deleteMany();
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    await getDb().$disconnect();
  });
}
