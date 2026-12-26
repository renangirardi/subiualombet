// Criteria 1 to 3 of docs/features/pick-correction.md: whose names have the
// button, what a correction stores, and no name twice. The real sign-in, check,
// page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openBoard, readBoard } from "@/testing/draftBoard.harness";
import { enter } from "@/testing/draftPage.harness";
import { addDraft, draftOf2027, pick } from "@/testing/draftPick.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import {
  buttonsOf,
  correct,
  draftWith,
  records,
  turnsWithButton,
} from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const [, BIA] = FRIENDS;
const SAVED = { problem: null };
const TAKEN = { problem: "name_taken" };
const PAGE = "/seasons/2027/draft";
const FAMOUS = Array.from({ length: 20 }, (_, index) => `Famoso ${index + 1}`);
/** Each friend's five turns, in the order Caio, Ana, Duda, Bia. */
const FIVE = {
  Ana: [2, 7, 10, 15, 18],
  Bia: [4, 5, 12, 13, 20],
  Caio: [1, 8, 9, 16, 17],
  Duda: [3, 6, 11, 14, 19],
};

describe.skipIf(!testDatabaseUrl)("pick-correction: the record", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(revalidatePath).mockClear();
  });

  const names = async () => (await records()).map((row) => row.name);

  describe("criterion 1: one's own picks, at any time", () => {
    it("has the button on nobody's page with no pick", async () => {
      const { friends } = await draftOf2027();
      expect(await turnsWithButton(friends)).toEqual({
        Ana: [],
        Bia: [],
        Caio: [],
        Duda: [],
      });
    });

    it("has the button on turns 1, 8 and 9 only of Caio's page with 9 picks", async () => {
      const { friends } = await draftWith(FAMOUS.slice(0, 9));
      expect(await turnsWithButton(friends)).toEqual({
        Ana: [2, 7],
        Bia: [4, 5],
        Caio: [9, 1, 8],
        Duda: [3, 6],
      });
      const html = await openBoard(friends.Caio, "2027");
      expect(buttonsOf(html)).toEqual([
        [9, "Corrigir Famoso 9"],
        [1, "Corrigir Famoso 1"],
        [8, "Corrigir Famoso 8"],
      ]);
    });

    it("has the button on each friend's own five with 20 picks", async () => {
      const { friends } = await draftWith(FAMOUS);
      expect(await turnsWithButton(friends)).toEqual(FIVE);
    });

    it("never has the button for who replaced another after the draw", async () => {
      await draftWith(FAMOUS.slice(0, 9));
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      expect(await turnsWithButton({ Eva: eva })).toEqual({ Eva: [] });
    });

    it("saves a correction after the 20th pick", async () => {
      const { friends, draft } = await draftWith(FAMOUS);
      const asked = correct(friends.Bia, draft, 20, "Famoso 20", "Gal Costa");
      expect(await asked).toStrictEqual(SAVED);
      expect((await names())[19]).toBe("Gal Costa");
    });

    it("saves a correction of the draft of 2027 in 2029, with its button", async () => {
      vi.setSystemTime(new Date("2029-03-01T12:00:00Z"));
      const { friends, draft } = await draftWith(["Pele"]);
      expect((await turnsWithButton({ Caio: friends.Caio })).Caio).toEqual([1]);
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      ).toStrictEqual(SAVED);
      expect(await names()).toEqual(["Pelé"]);
    });
  });

  describe("criterion 2: correct and save", () => {
    it("changes only the name of that pick, keeping id, number, owner and created_at", async () => {
      const { friends, draft } = await draftWith(["Pele", "Zico"]);
      const [before, other] = await records();
      vi.setSystemTime(Date.now() + 60_000);
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "  Pelé "),
      ).toStrictEqual(SAVED);
      const [after, untouched] = await records();
      expect(after).toStrictEqual({
        ...before,
        name: "Pelé",
        normalizedName: "pele",
        updatedAt: after.updatedAt,
      });
      expect(after.updatedAt.getTime()).toBeGreaterThan(
        before.updatedAt.getTime(),
      );
      expect(untouched).toStrictEqual(other);
      expect(revalidatePath).toHaveBeenCalledWith(PAGE);
    });

    it("shows the new name to Duda on her next load", async () => {
      const { friends, draft } = await draftWith(["Pele"]);
      await correct(friends.Caio, draft, 1, "Pele", "Pelé");
      const html = await openBoard(friends.Duda, "2027");
      expect(readBoard(html).heading).toBe("Draft de 2027");
      expect(html).toContain(">Pelé</span>");
      expect(html).not.toContain("Pele<");
    });

    it.each([
      ["Pelé", "PELE", "pele"],
      ["Pelé", "Pele", "pele"],
      ["O’Neil", "O'Neil", "o'neil"],
      ["Jean Paul", "Jean-Paul", "jean-paul"],
    ])(
      "lets one's own %s become %s, not a duplicate of itself",
      async (from, to, normalizedName) => {
        const { friends, draft } = await draftWith([from]);
        expect(await correct(friends.Caio, draft, 1, from, to)).toStrictEqual(
          SAVED,
        );
        expect(await records()).toMatchObject([{ name: to, normalizedName }]);
      },
    );

    it("saves a name of 80 characters", async () => {
      const { friends, draft } = await draftWith(["Pele"]);
      const long = "a".repeat(80);
      expect(await correct(friends.Caio, draft, 1, "Pele", long)).toStrictEqual(
        SAVED,
      );
      expect(await names()).toEqual([long]);
    });

    it("corrects the same pick again and again", async () => {
      const { friends, draft } = await draftWith(["Pele"]);
      const steps = ["Pele", "Pelé", "Edson", "Pele"];
      for (let index = 1; index < steps.length; index++) {
        const [from, to] = [steps[index - 1], steps[index]];
        expect(await correct(friends.Caio, draft, 1, from, to)).toStrictEqual(
          SAVED,
        );
      }
      expect(await names()).toEqual(["Pele"]);
    });
  });

  describe("criterion 3: no name twice", () => {
    it.each([
      ["another friend's", ["Pele", "Zico"], "Ana", 2, "Zico", "PELÉ"],
      [
        "another of one's own",
        ["Pele", "Zico", "Elis", "Gal", "Nara", "Cal", "Lia", "Rita"],
        "Caio",
        8,
        "Rita",
        "pele",
      ],
    ])(
      "answers name_taken to a correction to %s name, saving nothing",
      async (_, saved, friend, number, current, name) => {
        const { friends, draft } = await draftWith(saved);
        const before = await records();
        expect(
          await correct(friends[friend], draft, number, current, name),
        ).toStrictEqual(TAKEN);
        expect(await records()).toStrictEqual(before);
        // The answer arrives with the page as it is now.
        expect(revalidatePath).toHaveBeenCalledWith(PAGE);
      },
    );

    it("does not count the names of another year's draft", async () => {
      const { friends, draft } = await draftWith(["Zico"]);
      await pick(friends.Caio, await addDraft(2028), 1, "Pele");
      expect(
        await correct(friends.Caio, draft, 1, "Zico", "Pele"),
      ).toStrictEqual(SAVED);
      expect(await names()).toEqual(["Pele", "Pele"]);
    });

    it("frees the old name, which can then be picked", async () => {
      const { friends, draft } = await draftWith(["Pele"]);
      await correct(friends.Caio, draft, 1, "Pele", "Cartola");
      expect(await pick(friends.Ana, draft, 2, "Pele")).toStrictEqual(SAVED);
      expect(await names()).toEqual(["Cartola", "Pele"]);
    });
  });
});
