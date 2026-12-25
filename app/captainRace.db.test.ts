// Criterion 3 of docs/features/captain-choice.md: the table of requests that
// cross. A trigger holds the first request's transaction open until the second
// is seen waiting on it, so that their order is the database's and not the
// clock's.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captainLogs,
  chooseCaptain,
  draftWithPicks,
  storedCaptains,
} from "@/testing/captain.harness";
import { storedPicks } from "@/testing/draftPick.harness";
import { correct } from "@/testing/pickCorrection.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const CHOSEN = { problem: "already_chosen" };

describe.skipIf(!testDatabaseUrl)("captain-choice: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(revalidatePath).mockClear();
  });
  afterEach(releaseHolds);

  /** Caio sends two choices; both find no captain before either commits. */
  async function crossing(first: number, second: number) {
    const { friends, draft } = await draftWithPicks();
    await holdEach("AFTER", "UPDATE ON season_players");
    return inOrder(
      () => chooseCaptain(friends.Caio, draft, first),
      () => chooseCaptain(friends.Caio, draft, second),
    );
  }

  const events = () => captainLogs().map((line) => line.event);

  it("saves turn 1 once and answers both null when it is sent twice at once", async () => {
    expect(await crossing(1, 1)).toStrictEqual([SAVED, SAVED]);
    expect(await storedCaptains()).toStrictEqual([{ by: "Caio", number: 1 }]);
    expect(events()).toEqual(["captain_saved"]);
  });

  it.each([
    [1, 8],
    [8, 1],
  ])(
    "keeps turn %i, committed first, and answers already_chosen to turn %i",
    async (first, second) => {
      expect(await crossing(first, second)).toStrictEqual([SAVED, CHOSEN]);
      expect(await storedCaptains()).toStrictEqual([
        { by: "Caio", number: first },
      ]);
      expect(events()).toEqual(["captain_saved"]);
    },
  );

  it.each([
    ["the captain first", true],
    ["the correction first", false],
  ])(
    "stores a captain and a correction of its pick with %s, answering both null",
    async (_, captainFirst) => {
      const { friends, draft } = await draftWithPicks();
      const choose = () => chooseCaptain(friends.Caio, draft, 1);
      const rename = () =>
        correct(friends.Caio, draft, 1, "Pelé", "Pelé Arantes");
      const [one, two] = captainFirst ? [choose, rename] : [rename, choose];
      expect([await one(), await two()]).toStrictEqual([SAVED, SAVED]);
      expect(await storedCaptains()).toStrictEqual([{ by: "Caio", number: 1 }]);
      const names = (await storedPicks()).map((pick) => pick.name);
      expect(names[0]).toBe("Pelé Arantes");
    },
  );
});
