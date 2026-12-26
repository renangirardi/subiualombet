// Criteria 1, 2 and 4 of docs/features/scoreboard.md, through the page: the
// real sign-in, check, page and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findDeaths } from "@/lib/db/deaths";
import {
  draftWithPicks,
  openCaptains,
  setCaptain,
} from "@/testing/captain.harness";
import { addDeath } from "@/testing/death.harness";
import {
  alertOf,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { readScoreboard, SCORE_TEXTS } from "@/testing/scoreboard.harness";
import {
  addExampleDeaths,
  AFTER,
  enterEva,
  exampleDraft,
  scoreboardFor,
} from "@/testing/scoreboardExample.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real query: wrapped so that a test can make it fail.
vi.mock("@/lib/db/deaths", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/deaths")>();
  return { ...actual, findDeaths: vi.fn(actual.findDeaths) };
});

const HEADING = "<h2>Placar</h2>";
const at = (html: string, text: string) => html.indexOf(text);

describe.skipIf(!testDatabaseUrl)("scoreboard on the season page", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(AFTER);
  });

  describe("criterion 1: where and who", () => {
    it.each(["Caio", "Ana"])(
      "shows %s the section between Seu capitão and As quatro listas",
      async (name) => {
        const { friends } = await draftWithPicks();
        const html = await openCaptains(friends[name]);
        expect(at(html, "Seu capitão</h2>")).toBeGreaterThan(-1);
        expect(at(html, HEADING)).toBeGreaterThan(at(html, "Seu capitão</h2>"));
        expect(at(html, "As quatro listas")).toBeGreaterThan(at(html, HEADING));
      },
    );

    it("shows Eva, who is not a player, the section first", async () => {
      await draftWithPicks();
      const html = await openCaptains(await enterEva());
      expect([...html.matchAll(/<h2[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(
        ["Placar", "As quatro listas", "Fora das listas"],
      );
    });

    it.each([0, 19])("shows no scoreboard with %i picks", async (count) => {
      const { friends } = await draftWithPicks(count);
      const html = await openCaptains(friends.Caio);
      expect(html).toContain("Listas e capitães de 2027");
      expect(html).not.toContain("Placar");
    });

    it.each(["2029", "abc"])(
      "shows no scoreboard on /seasons/%s, which has no lists",
      async (segment) => {
        const { friends } = await draftWithPicks();
        const html = await openCaptains(friends.Caio, segment);
        expect(html).toContain("Listas e capitães");
        expect(html).not.toContain("Placar");
      },
    );

    it("shows the unavailable view, and no zero points, when the deaths cannot be read", async () => {
      const { friends } = await draftWithPicks();
      vi.mocked(findDeaths).mockRejectedValueOnce(
        Object.assign(new Error("down"), { code: "P1001" }),
      );
      const html = await openCaptains(friends.Caio);
      expect(alertOf(html)).not.toBeNull();
      expect(html).not.toContain("Placar");
      expect(html).not.toContain("0 pontos");
      expect(logged.join()).toContain("P1001");
    });
  });

  describe("criterion 2: the example's table", () => {
    const CHOSEN = {
      rules: SCORE_TEXTS.rules,
      verdict: "Venceram em 2027: Ana e Duda.",
      friends: [
        "Ana 1º lugar 2 pontos",
        "Duda 1º lugar 2 pontos",
        "Caio 3º lugar 1 ponto",
        "Bia 4º lugar 0 pontos",
      ],
    };

    it.each(["Ana", "Duda", "Bia"])("gives %s its first row", async (name) => {
      const { friends } = await exampleDraft();
      expect(await scoreboardFor(friends[name])).toStrictEqual(CHOSEN);
    });

    it("gives Eva its first row, with Bia's place kept after she left the list", async () => {
      await exampleDraft();
      expect(await scoreboardFor(await enterEva())).toStrictEqual(CHOSEN);
    });

    it("gives Caio, with no captain, the reduced points and no winner", async () => {
      const { friends } = await exampleDraft();
      expect(await scoreboardFor(friends.Caio)).toStrictEqual({
        rules: SCORE_TEXTS.beforeChoice,
        verdict: SCORE_TEXTS.chooseFirst,
        friends: [
          "Duda 1º lugar 2 pontos",
          "Caio 2º lugar 1 ponto",
          "Ana 2º lugar 1 ponto",
          "Bia 4º lugar 0 pontos",
        ],
      });
    });

    it("gives Caio, once his captain is turn 1, the three winners", async () => {
      const { friends } = await exampleDraft();
      await setCaptain(1);
      expect(await scoreboardFor(friends.Caio)).toStrictEqual({
        rules: SCORE_TEXTS.rules,
        verdict: "Venceram em 2027: Caio, Ana e Duda.",
        friends: [
          "Caio 1º lugar 2 pontos",
          "Ana 1º lugar 2 pontos",
          "Duda 1º lugar 2 pontos",
          "Bia 4º lugar 0 pontos",
        ],
      });
    });

    it("counts in 2028 only the death of 2028's own draft", async () => {
      const { friends } = await exampleDraft();
      const board = await scoreboardFor(friends.Ana, "2028");
      // Turn 5 is Bia's, and Ana has no captain in that draft.
      expect(board!.friends).toStrictEqual([
        "Bia 1º lugar 1 ponto",
        "Caio 2º lugar 0 pontos",
        "Ana 2º lugar 0 pontos",
        "Duda 2º lugar 0 pontos",
      ]);
    });

    it("has the four in draft order, with 0 pontos and no place, with no death", async () => {
      vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
      const { friends } = await draftWithPicks();
      expect((await scoreboardFor(friends.Ana))!.friends).toStrictEqual([
        "Caio 0 pontos",
        "Ana 0 pontos",
        "Duda 0 pontos",
        "Bia 0 pontos",
      ]);
    });

    it("gives 6 points for all five names of a friend, captain included", async () => {
      const { friends } = await draftWithPicks();
      await setCaptain(2);
      for (const turn of [2, 7, 10, 15, 18]) await addDeath(turn);
      expect((await scoreboardFor(friends.Ana))!.friends[0]).toBe(
        "Ana 1º lugar 6 pontos",
      );
    });
  });

  describe("criterion 4: the year's end in São Paulo", () => {
    it("says who is ahead at 23:59 on 31 December, and who won at 00:00", async () => {
      vi.setSystemTime(new Date("2028-01-01T02:59:00Z"));
      const { friends } = await draftWithPicks();
      for (const turn of [2, 3, 4]) await setCaptain(turn);
      await addExampleDeaths();
      expect((await scoreboardFor(friends.Ana))!.verdict).toBe(
        "Empatados na frente: Ana e Duda.",
      );
      vi.setSystemTime(new Date("2028-01-01T03:00:00Z"));
      expect((await scoreboardFor(friends.Ana))!.verdict).toBe(
        "Venceram em 2027: Ana e Duda.",
      );
    });

    it.each([
      ["running", "2027-12-31T23:59:59-03:00", SCORE_TEXTS.noDeath],
      [
        "over",
        "2028-01-01T00:00:00-03:00",
        "Zero a zero! Ninguém pontuou em 2027, então os quatro venceram.",
      ],
    ])("says, with no death and the year %s, the sentence", async (...row) => {
      const [, moment, verdict] = row;
      vi.setSystemTime(new Date(moment));
      const { friends } = await draftWithPicks();
      expect((await scoreboardFor(friends.Ana))!.verdict).toBe(verdict);
    });

    it("says nobody has scored for a year drawn in December, before it starts", async () => {
      vi.setSystemTime(new Date("2026-12-20T15:00:00Z"));
      const { friends } = await draftWithPicks();
      const html = await openCaptains(friends.Caio);
      expect(readScoreboard(html)!.verdict).toBe(SCORE_TEXTS.noDeath);
    });
  });
});
