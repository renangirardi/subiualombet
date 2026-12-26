// Criterion 5 of docs/features/unlisted-death.md: steps 5 to 8 of the sequence,
// and what is decided again when something changes between the check and the
// write. The real sign-in, check, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import {
  deleteUnlistedDeath,
  saveUnlistedDeath,
} from "@/lib/db/unlistedDeaths";
import { draftWithPicks } from "@/testing/captain.harness";
import { NOON, TODAY } from "@/testing/death.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct, records } from "@/testing/pickCorrection.harness";
import {
  addUnlisted,
  recordUnlisted,
  removeUnlisted,
  storedUnlisted,
  unlistedLogs,
} from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a write.
vi.mock("@/lib/db/unlistedDeaths", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/db/unlistedDeaths")>();
  return {
    ...actual,
    saveUnlistedDeath: vi.fn(actual.saveUnlistedDeath),
    deleteUnlistedDeath: vi.fn(actual.deleteUnlistedDeath),
  };
});
const real = await vi.importActual<typeof import("@/lib/db/unlistedDeaths")>(
  "@/lib/db/unlistedDeaths",
);

const DONE = { problem: null };
const NAME = "Tim Maia";

describe.skipIf(!testDatabaseUrl)("unlisted-death: what is decided", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(saveUnlistedDeath)
      .mockReset()
      .mockImplementation(real.saveUnlistedDeath);
    vi.mocked(deleteUnlistedDeath)
      .mockReset()
      .mockImplementation(real.deleteUnlistedDeath);
    vi.mocked(revalidatePath).mockClear();
  });

  async function expectNoWrite() {
    expect(saveUnlistedDeath).not.toHaveBeenCalled();
    expect(deleteUnlistedDeath).not.toHaveBeenCalled();
  }

  describe("steps 5 to 8", () => {
    it("answers null to an undo of a name not here, writing and logging nothing", async () => {
      const { friends, draft } = await draftWithPicks();
      expect(await removeUnlisted(friends.Caio, draft, NAME)).toStrictEqual(
        DONE,
      );
      await expectNoWrite();
      expect(unlistedLogs()).toEqual([]);
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
    });

    it("answers null to a record already stored with this date, keeping who recorded it", async () => {
      const { friends, draft } = await draftWithPicks();
      await addUnlisted(NAME);
      expect(
        await recordUnlisted(friends.Bia, draft, "tim maia"),
      ).toStrictEqual(DONE);
      await expectNoWrite();
      expect(await storedUnlisted()).toStrictEqual([
        { name: NAME, date: TODAY, by: "Ana" },
      ]);
      expect(unlistedLogs()).toEqual([]);
    });

    it.each([
      ["record", recordUnlisted, "already_recorded"],
      ["undo", removeUnlisted, "changed"],
    ] as const)(
      "answers to %s a name stored with another date, keeping it",
      async (_, send, problem) => {
        const { friends, draft } = await draftWithPicks();
        await addUnlisted(NAME, "2027-07-27");
        expect(await send(friends.Bia, draft, NAME)).toStrictEqual({
          problem,
        });
        await expectNoWrite();
        expect((await storedUnlisted())[0].date).toBe("2027-07-27");
        expect(unlistedLogs()).toEqual([]);
      },
    );
  });

  it("keeps a record made with another date between the check and the deletion", async () => {
    const { friends, draft } = await draftWithPicks();
    await addUnlisted(NAME);
    vi.mocked(deleteUnlistedDeath).mockImplementationOnce(async (asked) => {
      await getDb().unlistedDeath.deleteMany();
      await addUnlisted(NAME, "2027-07-27", "Bia");
      return real.deleteUnlistedDeath(asked);
    });
    expect(await removeUnlisted(friends.Caio, draft, NAME)).toStrictEqual({
      problem: "changed",
    });
    expect(await storedUnlisted()).toStrictEqual([
      { name: NAME, date: "2027-07-27", by: "Bia" },
    ]);
  });

  it("stores both when a pick is corrected to the name between the check and the save", async () => {
    const { friends, draft } = await draftWithPicks();
    vi.mocked(saveUnlistedDeath).mockImplementationOnce(async (asked) => {
      await correct(friends.Caio, draft, 1, "Pelé", NAME);
      useBrowser(friends.Ana);
      return real.saveUnlistedDeath(asked);
    });
    expect(await recordUnlisted(friends.Ana, draft, NAME)).toStrictEqual(DONE);
    expect(await storedUnlisted()).toHaveLength(1);
    expect((await records())[0].name).toBe(NAME);
  });
});
