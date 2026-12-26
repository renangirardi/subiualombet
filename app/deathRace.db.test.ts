// Criterion 5 of docs/features/death-record.md: the table of requests that
// cross. For its first three rows a trigger holds the first request's
// transaction open until the second is seen waiting on it, so that their order
// is the database's and not the clock's. The last two hold in sequence.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chooseCaptain,
  draftWithPicks,
  storedCaptains,
} from "@/testing/captain.harness";
import {
  addDeath,
  deathLogs,
  NOON,
  recordDeath,
  removeDeath,
  storedDeaths,
  TODAY,
} from "@/testing/death.harness";
import { storedPicks } from "@/testing/draftPick.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import { correct } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };

describe.skipIf(!testDatabaseUrl)("death-record: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(revalidatePath).mockClear();
  });
  afterEach(releaseHolds);

  const events = () => deathLogs().map((line) => line.event);

  describe("criterion 5: two friends at once", () => {
    it.each([
      ["the same date", TODAY, "2027-07-28", null],
      ["another date", TODAY, "2027-07-27", "already_recorded"],
      ["another, later date", "2027-07-27", TODAY, "already_recorded"],
    ])(
      "keeps the first record when the second has %s",
      async (_, first, second, problem) => {
        const { friends, draft } = await draftWithPicks();
        await holdEach("AFTER", "INSERT ON deaths");
        expect(
          await inOrder(
            () => recordDeath(friends.Ana, draft, 1, first),
            () => recordDeath(friends.Bia, draft, 1, second),
          ),
        ).toStrictEqual([DONE, { problem }]);
        expect(await storedDeaths()).toStrictEqual([
          { number: 1, date: first, by: "Ana" },
        ]);
        expect(events()).toEqual(["death_recorded"]);
      },
    );

    it("erases the record once when the same undo is sent twice, answering both null", async () => {
      const { friends, draft } = await draftWithPicks();
      await addDeath(1);
      await addDeath(2);
      await holdEach("AFTER", "DELETE ON deaths");
      expect(
        await inOrder(
          () => removeDeath(friends.Ana, draft, 1),
          () => removeDeath(friends.Bia, draft, 1),
        ),
      ).toStrictEqual([DONE, DONE]);
      expect((await storedDeaths()).map((each) => each.number)).toEqual([2]);
      expect(events()).toEqual(["death_removed"]);
    });
  });

  describe("criterion 5: in sequence", () => {
    it("answers changed to an old page's undo of a death recorded again as the 29th", async () => {
      vi.setSystemTime(new Date("2027-07-29T15:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Ana, draft, 1, TODAY);
      await removeDeath(friends.Bia, draft, 1, TODAY);
      await recordDeath(friends.Bia, draft, 1, "2027-07-29");
      expect(await removeDeath(friends.Caio, draft, 1, TODAY)).toStrictEqual({
        problem: "changed",
      });
      expect(await storedDeaths()).toStrictEqual([
        { number: 1, date: "2027-07-29", by: "Bia" },
      ]);
    });

    it.each([
      ["the death first", true],
      ["the correction and the captain first", false],
    ])(
      "stores a death, a correction of the name and that captain, with %s",
      async (_, deathFirst) => {
        const { friends, draft } = await draftWithPicks();
        const death = () => recordDeath(friends.Ana, draft, 1);
        const others = async () => [
          await correct(friends.Caio, draft, 1, "Pelé", "Pelé Arantes"),
          await chooseCaptain(friends.Caio, draft, 1),
        ];
        if (deathFirst) expect(await death()).toStrictEqual(DONE);
        expect(await others()).toStrictEqual([DONE, DONE]);
        if (!deathFirst) expect(await death()).toStrictEqual(DONE);
        expect(await storedDeaths()).toStrictEqual([
          { number: 1, date: TODAY, by: "Ana" },
        ]);
        expect(await storedCaptains()).toStrictEqual([
          { by: "Caio", number: 1 },
        ]);
        expect((await storedPicks())[0].name).toBe("Pelé Arantes");
      },
    );
  });
});
