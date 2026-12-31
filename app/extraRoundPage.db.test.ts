// Criterion 3 of docs/features/extra-round.md, as the server builds the pages:
// the draft page with extra rounds, what the other open pages are sent, the
// corrections, and `/`, which does not change.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as homeRoute } from "@/app/api/home/route";
import { GET as seasonRoute } from "@/app/api/seasons/[year]/route";
import { getDb } from "@/lib/db/getDb";
import { seasonAnswer } from "@/lib/contracts/seasonState";
import { turnNews } from "@/lib/draft/describeChange";
import { addPicks } from "@/testing/captain.harness";
import { openBoard, readBoard } from "@/testing/draftBoard.harness";
import { load } from "@/testing/draftPage.harness";
import {
  draftOf2027,
  pick,
  readTurns,
  type Friends,
} from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import { exampleWorld, ROUND_6_DAY } from "@/testing/extraRoundExample.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct, turnsWithButton } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const LINK = 'href="/seasons/2027"';
const FULL = "A rodada extra terminou: cada um tem 6 nomes.";

/** The draft of 2027 with its 20 picks and round 6. */
async function roundSix() {
  const world = await draftOf2027();
  await addPicks(2027);
  await openExtraRound(6, 1);
  return world;
}

/** What the route answers an open page of this browser. */
async function asked(browser: Browser) {
  switchTo(browser);
  const response = await seasonRoute(new Request("http://localhost/"), {
    params: Promise.resolve({ year: "2027" }),
  });
  return seasonAnswer.parse(await response.json()).board!;
}

async function home(friends: Friends) {
  switchTo(friends.Ana);
  const route = await (await homeRoute()).json();
  return { page: await load(friends.Ana), route };
}

describe.skipIf(!testDatabaseUrl)("extra-round draft page", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(ROUND_6_DAY);
  });

  describe("extra-round criterion 1: a year without extra rounds", () => {
    it("sends a board with no new field", async () => {
      const { friends } = await draftOf2027();
      await addPicks(2027);
      switchTo(friends.Ana);
      const response = await seasonRoute(new Request("http://localhost/"), {
        params: Promise.resolve({ year: "2027" }),
      });
      const { board } = await response.json();
      expect(Object.keys(board).sort()).toEqual([
        "onTurn",
        "ownPosition",
        "picks",
        "players",
        "startedAt",
        "year",
      ]);
    });
  });

  describe("extra-round criterion 3: the draft page", () => {
    it("lists round 6 first, marked current, extra and reversed", async () => {
      const { friends } = await roundSix();
      const html = await openBoard(friends.Bia, "2027");
      const board = readBoard(html);
      expect(board.rounds).toEqual(
        [6, 1, 2, 3, 4, 5].map((n) => `Rodada ${n}`),
      );
      expect(board.extra).toEqual(["Rodada 6"]);
      expect(board.reversed[0]).toBe(true);
      expect(board.starts[0]).toBe(21);
      expect(html).toMatch(
        /<p>Rodada atual<\/p><div [^>]*><h2 [^>]*>Rodada 6<\/h2><p>Rodada extra<\/p><p>Ordem inversa<\/p>/,
      );
      // Below the pick button.
      expect(html.indexOf(LINK)).toBeGreaterThan(
        html.indexOf('id="draft-pick-name"'),
      );
      expect(html.indexOf('id="draft-pick-name"')).toBeGreaterThan(-1);
    });

    it("lists, with the example, round 7 first and then 1 to 6", async () => {
      const { friends } = await exampleWorld();
      const board = readBoard(await openBoard(friends.Ana, "2027"));
      expect(board.rounds).toEqual(
        [7, 1, 2, 3, 4, 5, 6].map((n) => `Rodada ${n}`),
      );
      expect(board.extra).toEqual(["Rodada 7", "Rodada 6"]);
    });

    it("tells, after 24 of 24 picks, that the round is over and labels no state", async () => {
      const { friends, draft } = await roundSix();
      for (const [friend, turn] of [
        ["Bia", 21],
        ["Duda", 22],
        ["Ana", 23],
        ["Caio", 24],
      ] as const) {
        await pick(friends[friend], draft, turn, `Extra ${turn}`);
      }
      const html = await openBoard(friends.Caio, "2027");
      expect(readTurns(html).turnLine).toEqual([FULL]);
      expect(html).not.toContain("Rodada atual");
      expect(html).not.toContain("Rodada finalizada");
      expect(readBoard(html).rounds).toEqual(
        [1, 2, 3, 4, 5, 6].map((n) => `Rodada ${n}`),
      );
      expect(readTurns(html).button).toBe(false);
      expect(html).toContain(LINK);
    });

    it("tells an ended year with a turn left, and shows the friend and no name", async () => {
      const { friends } = await exampleWorld();
      vi.setSystemTime(new Date("2028-01-02T15:00:00Z"));
      // The sign-in of the example is three days old.
      const html = await openBoard(friends.Ana, "2027");
      expect(readTurns(html).turnLine).toEqual([
        "O ano acabou, e a rodada extra foi encerrada.",
      ]);
      expect(readTurns(html).button).toBe(false);
      // Round 7, last: the three turns with a friend and no name.
      expect(readBoard(html).rounds.at(-1)).toBe("Rodada 7");
      expect(readBoard(html).names.at(-1)).toEqual(["Ana", "Duda", "Bia"]);
      expect(html).not.toContain("Rodada atual");
    });

    it("sends the other open pages the pick of turn 21 and Duda's turn", async () => {
      const { friends, draft } = await roundSix();
      const before = await asked(friends.Duda);
      expect(before).toMatchObject({ extraRounds: 1, onTurn: false });
      await pick(friends.Bia, draft, 21, "Gal Costa");
      const after = await asked(friends.Duda);
      expect(after.picks).toHaveLength(21);
      expect(after.picks[20]).toBe("Gal Costa");
      expect(after.onTurn).toBe(true);
      expect(turnNews(await asked(friends.Ana))).toEqual({
        kind: "turnOf",
        friend: "Duda",
      });
    });

    it("lets Bia alone correct turn 21", async () => {
      const { friends, draft } = await roundSix();
      await addExtraPick(21, "Gal Costa", ROUND_6_DAY);
      const buttons = await turnsWithButton(friends);
      expect(
        Object.entries(buttons)
          .filter(([, turns]) => turns.includes(21))
          .map(([name]) => name),
      ).toEqual(["Bia"]);
      const current = "Gal Costa";
      expect(
        await correct(friends.Duda, draft, 21, current, "Maria Gal"),
      ).toStrictEqual({ problem: "failed" });
      expect(
        await correct(friends.Bia, draft, 21, current, "Maria Gal"),
      ).toStrictEqual({ problem: null });
      const stored = await getDb().pick.findFirstOrThrow({
        where: { number: 21 },
      });
      expect(stored.name).toBe("Maria Gal");
      expect(stored.createdAt).toEqual(ROUND_6_DAY);
    });

    it("shows `/` the same with and without an extra round", async () => {
      const { friends } = await draftOf2027();
      await addPicks(2027);
      const without = await home(friends);
      await openExtraRound(6, 1);
      expect(await home(friends)).toStrictEqual(without);
      await addExtraPick(21, "Gal Costa", ROUND_6_DAY);
      expect(await home(friends)).toStrictEqual(without);
    });
  });
});
