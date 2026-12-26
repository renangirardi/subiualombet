// Criterion 5 of docs/features/scoreboard.md, as the server holds it: the
// scoreboard follows what is stored. The real sign-in, check, page, actions and
// database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  chooseCaptain,
  draftWithPicks,
  FAMOUS,
  setCaptain,
} from "@/testing/captain.harness";
import {
  addDeath,
  NOON,
  recordDeath,
  removeDeath,
} from "@/testing/death.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct } from "@/testing/pickCorrection.harness";
import { AFTER, scoreboardFor } from "@/testing/scoreboardExample.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const PAGE = "/seasons/2027";
const NOBODY = [
  "Caio 0 pontos",
  "Ana 0 pontos",
  "Duda 0 pontos",
  "Bia 0 pontos",
];
const DUDA_FIRST = [
  "Duda 1º lugar 1 ponto",
  "Caio 2º lugar 0 pontos",
  "Ana 2º lugar 0 pontos",
  "Bia 2º lugar 0 pontos",
];

describe.skipIf(!testDatabaseUrl)("scoreboard criterion 5", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(revalidatePath).mockClear();
  });

  it("has Duda first once Caio records turn 6, on Bia's load too", async () => {
    const { friends, draft } = await draftWithPicks();
    expect(await recordDeath(friends.Caio, draft, 6)).toStrictEqual(DONE);
    // The page comes back with the answer.
    expect(revalidatePath).toHaveBeenCalledWith(PAGE);
    expect((await scoreboardFor(friends.Caio))!.friends).toStrictEqual(
      DUDA_FIRST,
    );
    expect((await scoreboardFor(friends.Bia))!.friends).toStrictEqual(
      DUDA_FIRST,
    );
  });

  it("has nobody with points once Caio undoes it", async () => {
    const { friends, draft } = await draftWithPicks();
    await recordDeath(friends.Caio, draft, 6);
    vi.mocked(revalidatePath).mockClear();
    expect(await removeDeath(friends.Caio, draft, 6)).toStrictEqual(DONE);
    expect(revalidatePath).toHaveBeenCalledWith(PAGE);
    expect((await scoreboardFor(friends.Caio))!.friends).toStrictEqual(NOBODY);
  });

  it("counts the others' captains 2 once Caio chooses his", async () => {
    const { friends, draft } = await draftWithPicks();
    await setCaptain(6);
    await addDeath(6);
    expect((await scoreboardFor(friends.Caio))!.friends[0]).toBe(
      "Duda 1º lugar 1 ponto",
    );
    vi.mocked(revalidatePath).mockClear();
    expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(DONE);
    expect(revalidatePath).toHaveBeenCalledWith(PAGE);
    expect((await scoreboardFor(friends.Caio))!.friends[0]).toBe(
      "Duda 1º lugar 2 pontos",
    );
  });

  // Turn 6 is Duda's, so the correction is hers. A captain is told apart by
  // the name, which is what a correction changes.
  it.each([
    ["a name", false, "1 ponto"],
    ["a captain's name", true, "2 pontos"],
  ])(
    "keeps every point when %s is corrected on the draft page",
    async (_, captain, points) => {
      const { friends, draft } = await draftWithPicks();
      await setCaptain(1);
      await setCaptain(2);
      if (captain) await setCaptain(6);
      await addDeath(6);
      const load = () =>
        Promise.all([
          scoreboardFor(friends.Caio),
          scoreboardFor(friends.Duda),
          scoreboardFor(friends.Bia),
        ]);
      const before = await load();
      expect(before[0]!.friends[0]).toBe(`Duda 1º lugar ${points}`);

      expect(
        await correct(friends.Duda, draft, 6, FAMOUS[5], "Gal Costa"),
      ).toStrictEqual(DONE);

      expect(await load()).toStrictEqual(before);
    },
  );

  it("changes the winners for everyone when a death is undone after the year", async () => {
    vi.setSystemTime(AFTER);
    const { friends, draft } = await draftWithPicks();
    await setCaptain(2);
    await addDeath(2);
    await addDeath(3);
    await addDeath(6);
    await addDeath(11);
    expect((await scoreboardFor(friends.Ana))!.verdict).toBe(
      "Venceu em 2027: Duda.",
    );
    await removeDeath(friends.Caio, draft, 3);
    await removeDeath(friends.Caio, draft, 6);
    expect((await scoreboardFor(friends.Ana))!.verdict).toBe(
      "Venceu em 2027: Ana.",
    );
  });
});
