// Criterion 4 of docs/features/extra-round.md: people already dead. The names
// outside the lists are refused, and a death is not dated before its pick.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { todayOfGame } from "@/lib/draft/death";
import { addPicks } from "@/testing/captain.harness";
import {
  deathLogs,
  recordDeath,
  removeDeath,
  storedDeaths,
} from "@/testing/death.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import {
  draftOf2027,
  pick,
  pickLogs,
  readTurns,
  storedPicks,
} from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import {
  ROUND_6_DAY,
  exampleWorld,
  signInAt,
} from "@/testing/extraRoundExample.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct, correctionLogs } from "@/testing/pickCorrection.harness";
import { addUnlisted } from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const DEAD = { problem: "already_dead" };
const FAILED = { problem: "failed" };

/** Round 6 opened, with "Tim Maia" outside the lists. */
async function roundSix() {
  const world = await draftOf2027();
  await addPicks(2027);
  await openExtraRound(6, 1);
  await addUnlisted("Tim Maia", "2027-01-02");
  return world;
}

describe.skipIf(!testDatabaseUrl)("extra-round and the dead", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(ROUND_6_DAY);
  });

  describe("extra-round criterion 4: people already dead", () => {
    it("refuses Bia's TIM MAIA for turn 21, stores nothing and keeps her turn", async () => {
      const { friends, draft } = await roundSix();
      expect(await pick(friends.Bia, draft, 21, "TIM MAIA")).toStrictEqual(
        DEAD,
      );
      expect(await getDb().pick.count()).toBe(20);
      const board = readTurns(await openBoard(friends.Bia, "2027"));
      expect(board.button).toBe(true);
      expect(board.turnLine).toContain("É a sua vez!");
      expect(pickLogs()).toEqual([]);
      expect(await pick(friends.Bia, draft, 21, "Gal Costa")).toStrictEqual(
        SAVED,
      );
    });

    it("refuses correcting turn 21 into a name outside the lists", async () => {
      const { friends, draft } = await roundSix();
      await addExtraPick(21, "Gal Costa", ROUND_6_DAY);
      const answer = await correct(
        friends.Bia,
        draft,
        21,
        "Gal Costa",
        "tim  maia",
      );
      expect(answer).toStrictEqual(DEAD);
      expect((await storedPicks()).at(-1)!.name).toBe("Gal Costa");
      expect(correctionLogs()).toEqual([]);
    });

    it("accepts a change of case and accents of a name since recorded outside", async () => {
      const { friends, draft } = await roundSix();
      await addExtraPick(21, "Gal Costa", ROUND_6_DAY);
      await addUnlisted("Gal Costa", "2027-02-05");
      expect(
        await correct(friends.Bia, draft, 21, "Gal Costa", "GAL CÓSTA"),
      ).toStrictEqual(SAVED);
    });

    it("keeps today's rule for a correction in the first five rounds", async () => {
      const { friends, draft } = await roundSix();
      // Turn 1 is Caio's.
      expect(
        await correct(friends.Caio, draft, 1, "Pelé", "Tim Maia"),
      ).toStrictEqual(SAVED);
    });

    it("refuses a death of turn 21 on 4 February and saves it on the 5th", async () => {
      const { friends, draft } = await roundSix();
      await addExtraPick(21, "Gal Costa", ROUND_6_DAY);
      expect(
        await recordDeath(friends.Ana, draft, 21, "2027-02-04"),
      ).toStrictEqual(FAILED);
      expect(deathLogs().at(-1)).toMatchObject({ reason: "bad_date" });
      expect(await storedDeaths()).toEqual([]);
      expect(
        await recordDeath(friends.Ana, draft, 21, "2027-02-05"),
      ).toStrictEqual(SAVED);
      expect(await storedDeaths()).toEqual([
        { number: 21, date: "2027-02-05", by: "Ana" },
      ]);
      expect(
        await removeDeath(friends.Caio, draft, 21, "2027-02-05"),
      ).toStrictEqual(SAVED);
      expect(await storedDeaths()).toEqual([]);
    });

    it("takes the pick's day in São Paulo, though it is already the next in UTC", async () => {
      const world = await roundSix();
      const lateNight = new Date("2027-02-06T02:30:00Z");
      const friends = await signInAt(lateNight);
      expect(
        await pick(friends.Bia, world.draft, 21, "Gal Costa"),
      ).toStrictEqual(SAVED);
      const stored = await getDb().pick.findFirstOrThrow({
        where: { number: 21 },
      });
      expect(todayOfGame(stored.createdAt)).toBe("2027-02-05");
      vi.setSystemTime(new Date("2027-02-10T15:00:00Z"));
      expect(
        await recordDeath(friends.Ana, world.draft, 21, "2027-02-04"),
      ).toStrictEqual(FAILED);
      expect(
        await recordDeath(friends.Ana, world.draft, 21, "2027-02-05"),
      ).toStrictEqual(SAVED);
    });

    it("still takes 1 January for turn 1", async () => {
      const { friends, draft } = await roundSix();
      expect(
        await recordDeath(friends.Ana, draft, 1, "2027-01-01"),
      ).toStrictEqual(SAVED);
    });

    it("has no death to record for an extra turn with no pick", async () => {
      const { friends, draft } = await exampleWorld();
      expect(await recordDeath(friends.Ana, draft, 26)).toStrictEqual(FAILED);
      expect(deathLogs().at(-1)).toMatchObject({ reason: "bad_request" });
      expect(await getDb().death.count()).toBe(4);
    });
  });
});
