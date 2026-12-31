// Criterion 5 of docs/features/extra-round.md: the lists, the captain and the
// points of a year with extra rounds, and who is told which captain.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import {
  addPicks,
  captainLogs,
  chooseCaptain,
  openCaptains,
  readCaptains,
  readLists,
  sentFor,
  setCaptain,
  storedCaptains,
} from "@/testing/captain.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import { draftOf2027 } from "@/testing/draftPick.harness";
import { openExtraRound } from "@/testing/extraRound.harness";
import {
  EXTRA,
  LAST_DAY,
  exampleWorld,
} from "@/testing/extraRoundExample.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { readScoreboard } from "@/testing/scoreboard.harness";
import { recordUnlisted } from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const row = (name: string, place: number, points: number) =>
  `${name} ${place}º lugar ${points} ${points === 1 ? "ponto" : "pontos"}`;

const CHOSEN = {
  verdict: "Na frente: Bia.",
  friends: [
    row("Bia", 1, 3),
    row("Caio", 2, 2),
    row("Ana", 3, 0),
    row("Duda", 3, 0),
  ],
};

const CAIO_SEES = {
  verdict: "Empatados na frente, sem o ponto extra dos capitães: Caio e Bia.",
  friends: [
    row("Caio", 1, 2),
    row("Bia", 1, 2),
    row("Ana", 3, 0),
    row("Duda", 3, 0),
  ],
};

describe.skipIf(!testDatabaseUrl)("extra-round lists and points", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(LAST_DAY);
  });

  describe("extra-round criterion 5: lists, captain and points", () => {
    it.each([
      ["Ana", CHOSEN],
      ["Duda", CHOSEN],
      ["Bia", CHOSEN],
      ["Caio", CAIO_SEES],
    ])("gives %s the Brief's table", async (name, table) => {
      const { friends } = await exampleWorld();
      const found = readScoreboard(await openCaptains(friends[name]));
      expect(found).toMatchObject(table);
    });

    it("lists 7 names for Caio and 6 for the others, extra ones last", async () => {
      const { friends } = await exampleWorld();
      const lists = readLists(await openCaptains(friends.Ana));
      expect(lists.map((each) => [each.friend, each.names.length])).toEqual([
        ["Caio", 7],
        ["Ana", 6],
        ["Duda", 6],
        ["Bia", 6],
      ]);
      expect(lists[0].names.slice(-2).map((each) => each.name)).toEqual([
        EXTRA[3],
        EXTRA[4],
      ]);
    });

    it("keeps lists, scoreboard, deaths and the captain's choice during round 6", async () => {
      const { friends } = await draftOf2027();
      await addPicks(2027);
      await openExtraRound(6, 1);
      const html = await openCaptains(friends.Caio);
      expect(readLists(html)).toHaveLength(4);
      expect(readScoreboard(html)).not.toBeNull();
      expect(html).toContain("Registrar morte");
      expect(html).toContain("Fora das listas");
      expect(readCaptains(html).buttons).toEqual([1, 8, 9, 16, 17]);
    });

    it("offers Caio his first five names only, with the sentence that says so", async () => {
      const { friends } = await exampleWorld();
      const html = await openCaptains(friends.Caio);
      expect(readCaptains(html).buttons).toEqual([1, 8, 9, 16, 17]);
      expect(html).toContain(
        "Escolha um dos seus cinco primeiros nomes. O capitão vale 2 pontos em vez de 1.",
      );
    });

    it("refuses Caio's request for turn 24, stores nothing and logs no turn", async () => {
      const { friends, draft } = await exampleWorld();
      expect(await chooseCaptain(friends.Caio, draft, 24)).toStrictEqual({
        problem: "failed",
      });
      expect((await storedCaptains()).map((each) => each.number)).toEqual([
        2, 3, 4,
      ]);
      expect(captainLogs().at(-1)).toMatchObject({ reason: "bad_request" });
      expect(captainLogs().at(-1)).not.toHaveProperty("number");
    });

    it("keeps a captain chosen before the round", async () => {
      const { friends } = await draftOf2027();
      await addPicks(2027);
      await setCaptain(8);
      const before = await getDb().seasonPlayer.findMany({
        orderBy: { position: "asc" },
      });
      await openExtraRound(6, 1);
      await openCaptains(friends.Caio);
      expect(
        await getDb().seasonPlayer.findMany({ orderBy: { position: "asc" } }),
      ).toStrictEqual(before);
    });

    it("counts an extra name as on a list for Fora das listas", async () => {
      const { friends, draft } = await exampleWorld();
      expect(
        await recordUnlisted(friends.Ana, draft, EXTRA[1], "2027-12-30"),
      ).toStrictEqual({ problem: "on_list" });
    });

    /** Moves Bia's captain to this turn. */
    async function biaNames(turn: number) {
      await getDb().seasonPlayer.updateMany({
        where: { position: 4 },
        data: { captainPickId: null },
      });
      await setCaptain(turn);
    }

    it("sends Caio the same whether Bia's captain is turn 4 (dead) or 5 (alive)", async () => {
      const { friends } = await exampleWorld();
      const seen = async () => [
        await sentFor(friends.Caio),
        await openBoard(friends.Caio, "2027"),
      ];
      const withDead = await seen();
      await biaNames(5);
      expect(await seen()).toStrictEqual(withDead);
      // The change does reach who may see it.
      const forAna = await sentFor(friends.Ana);
      await biaNames(4);
      expect(await sentFor(friends.Ana)).not.toBe(forAna);
    });
  });
});
