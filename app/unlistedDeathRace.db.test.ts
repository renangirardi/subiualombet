// Criterion 5 of docs/features/unlisted-death.md: requests that cross. For the
// first three rows of the crossing table of death-record a trigger holds the
// first request's transaction open until the second is seen waiting on it. The
// fourth holds in sequence.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftWithPicks } from "@/testing/captain.harness";
import { NOON, TODAY } from "@/testing/death.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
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

const DONE = { problem: null };

describe.skipIf(!testDatabaseUrl)("unlisted-death: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
  });
  afterEach(releaseHolds);

  const events = () => unlistedLogs().map((line) => line.event);

  describe("criterion 5: two friends at once", () => {
    it.each([
      ["the same date", TODAY, TODAY, "Jô Soares", null],
      ["the same date, spelled otherwise", TODAY, TODAY, "JO SOARES", null],
      ["another date", TODAY, "2027-07-27", "Jô Soares", "already_recorded"],
      ["a later date", "2027-07-27", TODAY, "JO SOARES", "already_recorded"],
    ])(
      "keeps the first record when the second has %s",
      async (_, first, second, spelled, problem) => {
        const { friends, draft } = await draftWithPicks();
        await holdEach("AFTER", "INSERT ON unlisted_deaths");
        expect(
          await inOrder(
            () => recordUnlisted(friends.Ana, draft, "Jô Soares", first),
            () => recordUnlisted(friends.Bia, draft, spelled, second),
          ),
        ).toStrictEqual([DONE, { problem }]);
        expect(await storedUnlisted()).toStrictEqual([
          { name: "Jô Soares", date: first, by: "Ana" },
        ]);
        expect(events()).toEqual(["unlisted_death_recorded"]);
      },
    );

    it("erases the record once when the same undo is sent twice, answering both null", async () => {
      const { friends, draft } = await draftWithPicks();
      await addUnlisted("Tim Maia");
      await addUnlisted("Jô Soares");
      await holdEach("AFTER", "DELETE ON unlisted_deaths");
      expect(
        await inOrder(
          () => removeUnlisted(friends.Ana, draft, "Tim Maia"),
          () => removeUnlisted(friends.Bia, draft, "Tim Maia"),
        ),
      ).toStrictEqual([DONE, DONE]);
      expect((await storedUnlisted()).map((each) => each.name)).toEqual([
        "Jô Soares",
      ]);
      expect(events()).toEqual(["unlisted_death_removed"]);
    });
  });

  describe("criterion 5: in sequence", () => {
    it("answers changed to an old page's undo of a name recorded again with another date", async () => {
      vi.setSystemTime(new Date("2027-07-29T15:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia", TODAY);
      await removeUnlisted(friends.Bia, draft, "Tim Maia", TODAY);
      await recordUnlisted(friends.Bia, draft, "Tim Maia", "2027-07-29");
      expect(
        await removeUnlisted(friends.Caio, draft, "Tim Maia", TODAY),
      ).toStrictEqual({ problem: "changed" });
      expect(await storedUnlisted()).toStrictEqual([
        { name: "Tim Maia", date: "2027-07-29", by: "Bia" },
      ]);
    });

    it("answers null to the same record sent again after a lost answer", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia");
      expect(
        await recordUnlisted(friends.Ana, draft, "Tim Maia"),
      ).toStrictEqual(DONE);
      expect(await storedUnlisted()).toHaveLength(1);
    });
  });
});
