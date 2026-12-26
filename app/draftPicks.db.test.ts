// Criteria 1 and 3 of docs/features/draft-picks.md, end to end over a real
// Postgres: the real sign-in, check, page, action and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openBoard } from "@/testing/draftBoard.harness";
import { NAMES, enter } from "@/testing/draftPage.harness";
import {
  ORDER,
  addDraft,
  draftOf2027,
  pick,
  pickLogs,
  picks,
  readTurns,
  storedPicks,
} from "@/testing/draftPick.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const TAKEN = { problem: "name_taken" };
const [, BIA] = FRIENDS;

// The snake of the order Caio, Ana, Duda, Bia, turn 1 to 20.
const FORWARD = ORDER;
const BACKWARD = [...ORDER].reverse();
const OWNERS = [FORWARD, BACKWARD, FORWARD, BACKWARD, FORWARD].flat();
const FAMOUS = OWNERS.map((_, index) => `Famoso número ${index + 1}`);

/** The board table of the Brief, with `count` picks saved, for one friend. */
function expected(count: number, friend: string) {
  const turn = OWNERS[count];
  const onTurn = friend === turn;
  const line =
    count === 20
      ? ["O draft terminou: cada um tem seus cinco nomes."]
      : [
          ...(onTurn ? ["É a sua vez!"] : []),
          ...(count === 0 ? ["Quem começa: Caio"] : []),
          ...(count > 0 && !onTurn ? [`Agora é a vez de: ${turn}`] : []),
        ];
  const turns = OWNERS.map((owner, index) =>
    index < count ? [owner, FAMOUS[index]] : [owner],
  );
  // In page order: the current round first (current-round-first).
  const first = count === 20 ? 0 : count - (count % 4);
  return {
    turnLine: line,
    button: count < 20 && onTurn,
    explanation: count < 20,
    turns: [...turns.slice(first), ...turns.slice(0, first)],
  };
}

describe.skipIf(!testDatabaseUrl)("draft-picks", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.mocked(revalidatePath).mockClear();
  });

  describe("criterion 1: twenty turns", () => {
    it("shows each friend the board table on every load from 0 to 20 picks, and saves nothing after", async () => {
      const { friends, draft } = await draftOf2027();
      for (let count = 0; count <= 20; count += 1) {
        for (const friend of NAMES) {
          const html = await openBoard(friends[friend], "2027");
          expect(
            readTurns(html),
            `${count} picks, seen by ${friend}`,
          ).toStrictEqual(expected(count, friend));
        }
        if (count === 20) break;
        expect(
          await pick(friends[OWNERS[count]], draft, count + 1, FAMOUS[count]),
        ).toStrictEqual(SAVED);
        expect(revalidatePath).toHaveBeenLastCalledWith("/seasons/2027/draft");
      }

      const all = await storedPicks();
      expect(all).toStrictEqual(
        FAMOUS.map((name, index) => ({
          number: index + 1,
          name,
          by: OWNERS[index],
        })),
      );
      for (const friend of NAMES) {
        expect(all.filter((each) => each.by === friend)).toHaveLength(5);
      }

      // The last request again, then requests no page offers.
      expect(await pick(friends.Bia, draft, 20, FAMOUS[19])).toStrictEqual(
        SAVED,
      );
      expect(await pick(friends.Bia, draft, 20, "Outra")).toStrictEqual({
        problem: "turn_over",
      });
      expect(await pick(friends.Caio, draft, 1, "Outra")).toStrictEqual({
        problem: "turn_over",
      });
      expect(await pick(friends.Caio, draft, 21, "Outra")).toStrictEqual({
        problem: "failed",
      });
      expect(await storedPicks()).toStrictEqual(all);
    });
  });

  describe("criterion 3: no name twice", () => {
    it.each(["Pelé", "PELE", " pele", "  PeLé  "])(
      "answers name_taken to %j from another friend, keeping the turn",
      async (again) => {
        const { friends, draft } = await draftOf2027();
        await picks(friends, draft, ["Pelé"]);
        expect(await pick(friends.Ana, draft, 2, again)).toStrictEqual(TAKEN);
        expect(await storedPicks()).toStrictEqual([
          { number: 1, name: "Pelé", by: "Caio" },
        ]);
        const board = readTurns(await openBoard(friends.Ana, "2027"));
        expect(board.turnLine).toContain("É a sua vez!");
        expect(board.button).toBe(true);
        expect(pickLogs()).toHaveLength(1); // Only the saved pick.
      },
    );

    it.each([
      ["apostrophe", "O’Neil", "O'Neil"],
      ["hyphen", "Jean\u2010Claude", "Jean-Claude"],
    ])(
      "answers name_taken to another kind of %s, showing the one typed first",
      async (_, first, again) => {
        const { friends, draft } = await draftOf2027();
        await picks(friends, draft, [first]);
        expect(await pick(friends.Ana, draft, 2, again)).toStrictEqual(TAKEN);
        expect(await storedPicks()).toStrictEqual([
          { number: 1, name: first, by: "Caio" },
        ]);
        const board = readTurns(await openBoard(friends.Ana, "2027"));
        expect(board.turns[0]).toStrictEqual(["Caio", first]);
        expect(board.turnLine).toContain("É a sua vez!");
      },
    );

    it("answers name_taken to the friend who saved the name, on a later turn", async () => {
      const { friends, draft } = await draftOf2027();
      await picks(friends, draft, ["Elis", "Ana Maria", "Cartola", "Pelé"]);
      expect(await pick(friends.Bia, draft, 5, "PELE")).toStrictEqual(TAKEN);
      expect(await storedPicks()).toHaveLength(4);
    });

    it("accepts the name in another year's draft", async () => {
      const { friends, draft } = await draftOf2027();
      const other = await addDraft(2028);
      await picks(friends, draft, ["Pelé"]);
      expect(await pick(friends.Caio, other, 1, "Pelé")).toStrictEqual(SAVED);
      expect(await storedPicks(2028)).toHaveLength(1);
    });

    it('accepts "P Silva" after "P. Silva"', async () => {
      const { friends, draft } = await draftOf2027();
      await picks(friends, draft, ["P. Silva", "P Silva"]);
      expect((await storedPicks()).map((each) => each.name)).toEqual([
        "P. Silva",
        "P Silva",
      ]);
    });

    it("saves the cleaned name, and markup as text", async () => {
      const { friends, draft } = await draftOf2027();
      await picks(friends, draft, ["  Elis\t\u200b Regina\u0000 ", "<b>x</b>"]);
      expect((await storedPicks()).map((each) => each.name)).toEqual([
        "Elis Regina",
        "<b>x</b>",
      ]);
      const html = await openBoard(friends.Bia, "2027");
      expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
      expect(html).not.toContain("<b>x</b>");
    });
  });

  describe("edge cases", () => {
    it("gives no turn to a friend who replaced another, and waits for the one who left", async () => {
      const { friends, draft } = await draftOf2027();
      await picks(friends, draft, ["Elis", "Cartola", "Pelé"]); // Bia's turn
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      for (const browser of [eva, friends.Caio]) {
        const board = readTurns(await openBoard(browser, "2027"));
        expect(board.turnLine).toEqual(["Agora é a vez de: Bia"]);
        expect(board.button).toBe(false);
      }
      expect(await pick(eva, draft, 4, "Gal")).toStrictEqual({
        problem: "failed",
      });
      expect(await storedPicks()).toHaveLength(3);

      vi.stubEnv("ALLOWED_EMAILS", LIST);
      expect(await pick(friends.Bia, draft, 4, "Gal")).toStrictEqual(SAVED);
    });

    it("goes on by its address on 1 January and after", async () => {
      vi.setSystemTime(new Date("2029-01-01T03:00:00Z"));
      const { friends, draft } = await draftOf2027();
      await picks(friends, draft, ["Elis"]);
      expect(await storedPicks()).toHaveLength(1);
    });
  });
});
