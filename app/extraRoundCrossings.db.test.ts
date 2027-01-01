// Criterion 5 of docs/features/extra-round-opening.md: the table of requests
// that cross. A trigger holds the first request's transaction open, so that
// their order is the database's and not the clock's.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import {
  addDeath,
  recordDeath,
  removeDeath,
  storedDeaths,
} from "@/testing/death.harness";
import { pick, storedPicks } from "@/testing/draftPick.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  holdEach,
  inOrder,
  releaseHolds,
  whileHeld,
  whileSeasonLocked,
} from "@/testing/heldRequests";
import {
  askCancelling,
  askOpening,
  dryWorld,
  openedAtOf,
  roundLogs,
  roundMonths,
  saoPaulo,
  storedRounds,
} from "@/testing/roundOpening.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const HAD_POINTS = { problem: "had_points" };
const MARCH_10 = saoPaulo("2027-03-10T12:00");
const DIED = "2027-01-31";

/** Never a number 7 without a 6, nor a pick without its round. */
async function expectWhole() {
  const numbers = (await storedRounds()).map((each) => each.number);
  expect(numbers).toEqual(numbers.map((_, index) => 6 + index));
  const extra = await getDb().pick.findMany({
    where: { number: { gt: 20 } },
    select: { number: true, extraRound: { select: { number: true } } },
  });
  for (const { number, extraRound } of extra) {
    expect(extraRound?.number).toBe(6 + Math.floor((number - 21) / 4));
  }
}

/** Round 6 of January, opened through the app on 10 February. */
async function opened(now = saoPaulo("2027-02-10T12:00")) {
  const world = await dryWorld();
  await askOpening(world.friends.Ana, world.draft, 1);
  const openedAt = await openedAtOf(6);
  if (now.getTime() > Date.now()) vi.setSystemTime(now);
  return { ...world, openedAt };
}

const events = () => roundLogs().map((line) => line.event);

describe.skipIf(!testDatabaseUrl)("extra-round-opening: crossings", () => {
  useTestDatabase();
  setUpSignInWorld();
  afterEach(releaseHolds);
  afterEach(expectWhole);

  describe("extra-round-opening criterion 5: requests that cross", () => {
    it.each([
      ["Ana", "Bia"],
      ["Bia", "Ana"],
    ])(
      "opens one round 6 for %s and then %s, both answered null",
      async (first, second) => {
        const { friends, draft } = await dryWorld();
        await holdEach("AFTER", "INSERT ON extra_rounds");
        expect(
          await inOrder(
            () => askOpening(friends[first], draft, 1),
            () => askOpening(friends[second], draft, 1),
          ),
        ).toStrictEqual([DONE, DONE]);
        expect((await storedRounds()).map((each) => each.by)).toEqual([first]);
        expect(events()).toEqual(["extra_round_opened"]);
      },
    );

    it("cancels 6 and then opens February's, which is 6", async () => {
      // Signed in on 10 February; the cancelling and February come in March.
      const { friends, draft, openedAt } = await opened(MARCH_10);
      await holdEach("AFTER", "DELETE ON extra_rounds");
      expect(
        await inOrder(
          () => askCancelling(friends.Caio, draft, 6, openedAt),
          () => askOpening(friends.Bia, draft, 2),
        ),
      ).toStrictEqual([DONE, DONE]);
      expect(await roundMonths()).toEqual([[6, 2]]);
    });

    it("opens February's 7 and then answers changed to the cancellation of 6", async () => {
      const { friends, draft, openedAt } = await opened(MARCH_10);
      await holdEach("AFTER", "INSERT ON extra_rounds");
      expect(
        await inOrder(
          () => askOpening(friends.Bia, draft, 2),
          () => askCancelling(friends.Caio, draft, 6, openedAt),
        ),
      ).toStrictEqual([DONE, { problem: "changed" }]);
      expect(await roundMonths()).toEqual([
        [6, 1],
        [7, 2],
      ]);
    });

    it("answers had_points when the January death is recorded first", async () => {
      const { friends, draft } = await dryWorld();
      expect(await recordDeath(friends.Bia, draft, 4, DIED)).toStrictEqual(
        DONE,
      );
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(HAD_POINTS);
      expect(await storedRounds()).toStrictEqual([]);
    });

    it("keeps the round and the death when the death is recorded before the opening commits", async () => {
      const { friends, draft } = await dryWorld();
      await holdEach("AFTER", "INSERT ON extra_rounds");
      // The death takes no lock, so it does not wait for the opening.
      const [opening, death] = await whileHeld(
        () => askOpening(friends.Ana, draft, 1),
        () => recordDeath(friends.Bia, draft, 4, DIED),
      );
      expect([opening, death]).toStrictEqual([DONE, DONE]);
      expect(await roundMonths()).toEqual([[6, 1]]);
      expect(await storedDeaths()).toHaveLength(1);
    });

    it("keeps the round and the death when the death has not committed as the opening reads", async () => {
      const { friends, draft } = await dryWorld();
      await holdEach("AFTER", "INSERT ON deaths");
      const [death, opening] = await whileHeld(
        () => recordDeath(friends.Bia, draft, 4, DIED),
        () => askOpening(friends.Ana, draft, 1),
      );
      expect([death, opening]).toStrictEqual([DONE, DONE]);
      expect(await roundMonths()).toEqual([[6, 1]]);
      expect(await storedDeaths()).toHaveLength(1);
    });

    it("opens the round when the only January death is undone first", async () => {
      const { friends, draft } = await dryWorld();
      await addDeath(4, DIED);
      await removeDeath(friends.Bia, draft, 4, DIED);
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(DONE);
      expect(await roundMonths()).toEqual([[6, 1]]);
      expect(await storedDeaths()).toStrictEqual([]);
    });

    it("answers had_points while the undo has not committed, and the death goes", async () => {
      const { friends, draft } = await dryWorld();
      await addDeath(4, DIED);
      await holdEach("AFTER", "DELETE ON deaths");
      const [undo, opening] = await whileHeld(
        () => removeDeath(friends.Bia, draft, 4, DIED),
        () => askOpening(friends.Ana, draft, 1),
      );
      expect([undo, opening]).toStrictEqual([DONE, HAD_POINTS]);
      expect(await storedRounds()).toStrictEqual([]);
      expect(await storedDeaths()).toStrictEqual([]);
    });

    it("keeps the round and the pick when Bia's pick comes first: has_picks", async () => {
      const { friends, draft, openedAt } = await opened();
      await holdEach("AFTER", "INSERT ON picks");
      expect(
        await inOrder(
          () => pick(friends.Bia, draft, 21, "Gal Costa"),
          () => askCancelling(friends.Caio, draft, 6, openedAt),
        ),
      ).toStrictEqual([DONE, { problem: "has_picks" }]);
      expect(await roundMonths()).toEqual([[6, 1]]);
      expect(await storedPicks()).toHaveLength(21);
    });

    it("keeps neither when the cancelling comes first: round_closed", async () => {
      const { friends, draft, openedAt } = await opened();
      await holdEach("AFTER", "DELETE ON extra_rounds");
      expect(
        await inOrder(
          () => askCancelling(friends.Caio, draft, 6, openedAt),
          () => pick(friends.Bia, draft, 21, "Gal Costa"),
        ),
      ).toStrictEqual([DONE, { problem: "round_closed" }]);
      expect(await storedRounds()).toStrictEqual([]);
      expect(await storedPicks()).toHaveLength(20);
    });

    it.each([
      ["Ana", "Caio"],
      ["Caio", "Ana"],
    ])(
      "leaves no round after %s and then %s cancel, both answered null",
      async (first, second) => {
        const { friends, draft, openedAt } = await opened();
        await holdEach("AFTER", "DELETE ON extra_rounds");
        expect(
          await inOrder(
            () => askCancelling(friends[first], draft, 6, openedAt),
            () => askCancelling(friends[second], draft, 6, openedAt),
          ),
        ).toStrictEqual([DONE, DONE]);
        expect(await storedRounds()).toStrictEqual([]);
        expect(events()).toEqual([
          "extra_round_opened",
          "extra_round_cancelled",
        ]);
      },
    );
  });

  describe("extra-round-opening: the time read after the lock decides", () => {
    it.each([
      ["the month turns", "2027-02-28T23:59", "2027-03-01T00:00", "expired"],
      ["the month ends", "2027-01-31T23:59", "2027-02-01T00:00", null],
    ])(
      "judges the opening by the later moment when %s while it waits",
      async (_, sent, later, problem) => {
        const { friends, draft } = await dryWorld({ now: saoPaulo(sent) });
        const answer = await whileSeasonLocked(
          () => askOpening(friends.Ana, draft, 1),
          () => vi.setSystemTime(saoPaulo(later)),
        );
        expect(answer).toStrictEqual({ problem });
        expect(await roundMonths()).toEqual(problem ? [] : [[6, 1]]);
      },
    );

    it("answers round_closed when the year ends while a cancellation waits", async () => {
      const now = saoPaulo("2027-12-31T23:59");
      const { friends, draft } = await dryWorld({ now });
      await askOpening(friends.Ana, draft, 11);
      const openedAt = await openedAtOf(6);
      const answer = await whileSeasonLocked(
        () => askCancelling(friends.Caio, draft, 6, openedAt),
        () => vi.setSystemTime(saoPaulo("2028-01-01T00:00")),
      );
      expect(answer).toStrictEqual({ problem: "round_closed" });
      expect(await storedRounds()).toHaveLength(1);
    });
  });
});
