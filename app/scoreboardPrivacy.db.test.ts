// Criteria 3 and 6 of docs/features/scoreboard.md: nothing the server sends
// tells a captain, and what never reaches the browser or the logs. The real
// sign-in, check, page and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftWithPicks, sentFor, setCaptain } from "@/testing/captain.harness";
import { addDeath } from "@/testing/death.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { readScoreboard, SCORE_TEXTS } from "@/testing/scoreboard.harness";
import { addExampleDeaths, AFTER } from "@/testing/scoreboardExample.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const RUNNING = new Date("2027-12-31T15:00:00Z");
const MOMENTS = [
  ["while the year runs", RUNNING],
  ["after the year", AFTER],
] as const;

describe.skipIf(!testDatabaseUrl)("scoreboard: what the server sends", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(RUNNING);
  });

  const noCaptain = () =>
    getDb().seasonPlayer.updateMany({ data: { captainPickId: null } });

  /** Ana's, Duda's and Bia's captains, by turn; Caio's when given. */
  async function captains(...turns: number[]) {
    await noCaptain();
    for (const turn of turns) await setCaptain(turn);
  }

  describe("criterion 3: no hint of a captain", () => {
    // Turns 2 and 6 have a death; 18 and 3 are alive.
    it.each(MOMENTS)(
      "sends Caio, before his choice, the same whichever Ana and Duda chose, %s",
      async (_, moment) => {
        vi.setSystemTime(moment);
        const { friends } = await draftWithPicks();
        await addExampleDeaths();
        const sent = [];
        for (const [ana, duda] of [
          [2, 6],
          [2, 3],
          [18, 6],
          [18, 3],
        ]) {
          await captains(ana, duda, 4);
          sent.push(await sentFor(friends.Caio));
        }
        // Guards against comparing pages with no points on them.
        expect(readScoreboard(sent[0])!.friends).toContain(
          "Duda 1º lugar 2 pontos",
        );
        for (const each of sent) expect(each).toBe(sent[0]);
      },
    );

    it.each(MOMENTS)(
      "does tell those two apart once Caio has chosen, %s",
      async (_, moment) => {
        vi.setSystemTime(moment);
        const { friends } = await draftWithPicks();
        await addExampleDeaths();
        await captains(1, 2, 6, 4);
        const dead = readScoreboard(await sentFor(friends.Caio))!.friends;
        await captains(1, 18, 3, 4);
        const alive = readScoreboard(await sentFor(friends.Caio))!.friends;
        expect(dead).not.toStrictEqual(alive);
      },
    );

    it.each([
      ["with no death", [], [2, 3, 4]],
      ["with only a captain's death", [2], [2, 3, 4]],
      ["with only another's death", [7], [2, 3, 4]],
      ["with no captain chosen by anyone", [2], []],
    ])("says the same rules to Caio %s", async (_, deaths, chosen) => {
      const { friends } = await draftWithPicks();
      for (const turn of deaths) await addDeath(turn);
      await captains(...chosen);
      const board = readScoreboard(await sentFor(friends.Caio))!;
      expect(board.rules).toBe(SCORE_TEXTS.beforeChoice);
    });

    it("sends no sign beside a friend's reduced points", async () => {
      const { friends } = await draftWithPicks();
      await addExampleDeaths();
      await captains(2, 3, 4);
      const board = readScoreboard(await sentFor(friends.Caio))!;
      expect(board.friends.join()).not.toMatch(/\+|pelo menos/);
    });
  });

  describe("criterion 6: private", () => {
    it.each([
      ["with no death", RUNNING, false, [1, 2]],
      ["before one's choice", RUNNING, true, [2]],
      ["with a choice made", RUNNING, true, [1, 2]],
      ["after the year", AFTER, true, [1, 2]],
    ])(
      "sends no email, record id or normalized name, and logs nothing, %s",
      async (_, moment, deaths, chosen) => {
        vi.setSystemTime(moment);
        const { friends } = await draftWithPicks();
        if (deaths) await addExampleDeaths();
        await captains(...chosen);
        const db = getDb();
        const ids = [
          ...(await db.user.findMany()),
          ...(await db.season.findMany()),
          ...(await db.seasonPlayer.findMany()),
          ...(await db.pick.findMany()),
          ...(await db.death.findMany()),
        ].map((row) => row.id);
        expect(ids.length).toBeGreaterThanOrEqual(29);
        logged.length = 0;
        const sent = await sentFor(friends.Caio);
        expect(readScoreboard(sent)).not.toBeNull();
        expect(sent).not.toContain("@");
        expect(sent).not.toContain("normalized");
        expect(sent).not.toContain('"elis"');
        for (const id of ids) expect(sent).not.toContain(id);
        expect(logged).toEqual([]);
      },
    );
  });
});
