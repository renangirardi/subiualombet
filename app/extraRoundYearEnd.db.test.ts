// Criterion 6 of docs/features/extra-round.md, on the server: the year closes
// the extra rounds, and nothing private is sent.
import { describe, expect, it, vi } from "vitest";
import { GET as seasonRoute } from "@/app/api/seasons/[year]/route";
import { getDb } from "@/lib/db/getDb";
import {
  addPicks,
  captainPage,
  openCaptains,
  readLists,
} from "@/testing/captain.harness";
import { draftPage, openBoard } from "@/testing/draftBoard.harness";
import {
  addDraft,
  pick,
  readTurns,
  storedPicks,
} from "@/testing/draftPick.harness";
import {
  BEFORE_MIDNIGHT,
  EXTRA,
  MIDNIGHT,
  exampleWorld,
  signInAt,
} from "@/testing/extraRoundExample.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct } from "@/testing/pickCorrection.harness";
import { readScoreboard } from "@/testing/scoreboard.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const CLOSED = "O ano acabou, e a rodada extra foi encerrada.";
const SAVED = { problem: null };

async function asked(browser: Browser) {
  switchTo(browser);
  const response = await seasonRoute(new Request("http://localhost/"), {
    params: Promise.resolve({ year: "2027" }),
  });
  return response.json();
}

describe.skipIf(!testDatabaseUrl)("extra-round and the end of the year", () => {
  useTestDatabase();
  setUpSignInWorld();

  describe("extra-round criterion 6: the year ends", () => {
    it("gives Ana the button for turn 26 at 23:59 on 31 December", async () => {
      const { friends } = await exampleWorld(BEFORE_MIDNIGHT);
      const board = readTurns(await openBoard(friends.Ana, "2027"));
      expect(board.button).toBe(true);
      expect(board.turnLine).toEqual(["É a sua vez!"]);
      expect((await asked(friends.Ana)).board).toMatchObject({
        onTurn: true,
        extraClosed: false,
      });
    });

    it("refuses her pick at 00:00, stores nothing and says why on the turn line", async () => {
      const { friends, draft } = await exampleWorld(BEFORE_MIDNIGHT);
      vi.setSystemTime(MIDNIGHT);
      expect(await pick(friends.Ana, draft, 26, "Gal Costa")).toStrictEqual({
        problem: "round_closed",
      });
      expect(await storedPicks()).toHaveLength(25);
      const board = readTurns(await openBoard(friends.Ana, "2027"));
      expect(board.turnLine).toEqual([CLOSED]);
      expect(board.button).toBe(false);
      expect((await asked(friends.Ana)).board).toMatchObject({
        onTurn: false,
        extraRounds: 2,
        extraClosed: true,
      });
    });

    it("answers a retry of a saved extra pick with no problem after the year", async () => {
      const { friends, draft } = await exampleWorld(BEFORE_MIDNIGHT);
      vi.setSystemTime(MIDNIGHT);
      expect(await pick(friends.Caio, draft, 25, EXTRA[4])).toStrictEqual(
        SAVED,
      );
    });

    it("keeps turn 25's point, and still takes its correction", async () => {
      const { draft } = await exampleWorld();
      const later = await signInAt(new Date("2028-03-01T15:00:00Z"));
      const found = readScoreboard(await openCaptains(later.Ana));
      expect(found!.friends[1]).toBe("Caio 2º lugar 2 pontos");
      expect(
        readLists(await openCaptains(later.Ana))[0].names.at(-1)!.name,
      ).toBe(EXTRA[4]);
      expect(
        await correct(later.Caio, draft, 25, EXTRA[4], "Milton Nascimento"),
      ).toStrictEqual(SAVED);
    });

    it("still takes turn 20 of a draft with 19 picks after its year", async () => {
      const friends = await signInAt(new Date("2028-01-02T15:00:00Z"));
      const draft = await addDraft(2027);
      await addPicks(2027, 19);
      expect(await pick(friends.Bia, draft, 20, "Gal Costa")).toStrictEqual(
        SAVED,
      );
    });

    it("sends no email, record id or normalized name", async () => {
      const { friends } = await exampleWorld(BEFORE_MIDNIGHT);
      const db = getDb();
      const records = [
        ...(await db.user.findMany()),
        ...(await db.season.findMany()),
        ...(await db.seasonPlayer.findMany()),
        ...(await db.pick.findMany()),
        ...(await db.death.findMany()),
        ...(await db.unlistedDeath.findMany()),
        ...(await db.extraRound.findMany()),
      ];
      const secrets = [
        "@example.com",
        ...records.map((each) => each.id),
        // Shorter ones, like "jo", are part of the markup's own words.
        ...[
          ...(await db.pick.findMany()),
          ...(await db.unlistedDeath.findMany()),
        ]
          .map((each) => each.normalizedName)
          .filter((name) => name.length >= 5),
      ];
      const sent: string[] = [];
      switchTo(friends.Ana);
      sent.push(JSON.stringify(await draftPage(friends.Ana, "2027")));
      sent.push(JSON.stringify(await captainPage(friends.Ana)));
      sent.push(await openBoard(friends.Ana, "2027"));
      sent.push(await openCaptains(friends.Ana));
      sent.push(JSON.stringify(await asked(friends.Ana)));
      for (const text of sent) {
        for (const secret of secrets) expect(text).not.toContain(secret);
      }
    });
  });
});
