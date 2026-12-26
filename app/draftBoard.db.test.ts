// Criteria 2 to 4 of docs/features/draft-board.md and its edge cases, end to
// end over a real Postgres: the real sign-in, check, pages and actions.
import { describe, expect, it, vi } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import { findSeasons } from "@/lib/db/seasons";
import { openBoard, readBoard, storeDraft } from "@/testing/draftBoard.harness";
import {
  confirm,
  enter,
  enterAll,
  load,
  read,
  storedNames,
} from "@/testing/draftPage.harness";
import { shownDraft, undo } from "@/testing/draftUndo.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, findSeasons: vi.fn(actual.findSeasons) };
});

const [, BIA] = FRIENDS;
const ORDER = ["Caio", "Ana", "Duda", "Bia"];
const BACKWARD = [...ORDER].reverse();
const OTHER = ["Bia", "Caio", "Ana", "Duda"];
const NO_YEAR = "Este endereço não é de nenhum draft.";
const noDraft = (year: number) => `Não há ordem sorteada para ${year}.`;
const JUNE_2027 = new Date("2027-06-15T12:00:00Z");
const QUERIES = [{ x: "1" }, { x: "" }, { x: ["1", "2"] }];

describe.skipIf(!testDatabaseUrl)("draft-board", () => {
  useTestDatabase();
  setUpSignInWorld();

  describe("criterion 2: the board", () => {
    it("shows all four the same board of the stored order, equal to `/`", async () => {
      vi.setSystemTime(JUNE_2027); // `/` shows 2027
      const browsers = await enterAll();
      await storeDraft(2027, ORDER);
      const pages = [];
      for (const browser of browsers) {
        pages.push(await openBoard(browser, "2027"));
      }
      // Caio, third in `browsers` and on turn, also has the button.
      expect(new Set(pages.filter((_, at) => at !== 2)).size).toBe(1);
      for (const page of pages) {
        expect(readBoard(page)).toEqual({
          heading: "Draft de 2027",
          starter: "Caio",
          rounds: [1, 2, 3, 4, 5].map((n) => `Rodada ${n}`),
          reversed: [false, true, false, true, false],
          starts: [1, 5, 9, 13, 17],
          names: [ORDER, BACKWARD, ORDER, BACKWARD, ORDER],
        });
      }
      expect(read(await load(browsers[0])).players).toEqual(ORDER);
    });

    it("shows the order a friend really drew, from the link on `/`", async () => {
      const [ana, bia] = await enterAll();
      await confirm(ana, 2026);
      const names = await storedNames(2026);
      const href = /<a[^>]*href="\/seasons\/(\d+)\/draft"/.exec(
        await load(bia),
      );
      expect(href?.[1]).toBe("2026");
      expect(readBoard(await openBoard(bia, href![1])).names[0]).toEqual(names);
    });
  });

  describe("criterion 4: every address", () => {
    it.each(["2028", "2000", "2100"])(
      'says "no draft" with the year %s, which has none',
      async (segment) => {
        const [ana] = await enterAll();
        await storeDraft(2027, ORDER);
        const html = await openBoard(ana, segment);
        expect(readBoard(html).heading).toBe(`Draft de ${segment}`);
        expect(html).toContain(`<p>${noDraft(Number(segment))}</p>`);
        expect(html).toContain('href="/"');
        expect(html).not.toContain("<ol");
      },
    );

    it.each([2000, 2100])(
      "opens the stored draft of %i, whatever today's date",
      async (year) => {
        const [ana] = await enterAll();
        await storeDraft(year, ORDER);
        const html = await openBoard(ana, String(year));
        expect(readBoard(html).names[0]).toEqual(ORDER);
      },
    );

    it.each([
      "1999",
      "2101",
      "27",
      "02027",
      "2027.0",
      "abc",
      "%202027",
      "２０２７",
    ])(
      'says "no draft" for %j, asking the database for no draft and logging nothing',
      async (segment) => {
        const [ana] = await enterAll();
        await storeDraft(2027, ORDER);
        vi.mocked(findSeasons).mockClear();
        logged.length = 0;
        const html = await openBoard(ana, segment);
        expect(readBoard(html).heading).toBe("Draft");
        expect(html).toContain(`<p>${NO_YEAR}</p>`);
        expect(html).toContain('href="/"');
        expect(findSeasons).not.toHaveBeenCalled();
        expect(logged).toEqual([]);
      },
    );

    it.each(["2027", "2028", "abc"])(
      "ignores a query, empty or repeated, on %s",
      async (segment) => {
        const [ana] = await enterAll();
        await storeDraft(2027, ORDER);
        const plain = await openBoard(ana, segment);
        for (const query of QUERIES) {
          expect(await openBoard(ana, segment, query)).toBe(plain);
        }
      },
    );

    it.each([
      ["June 2026", "2026-06-15T12:00:00Z"],
      ["1 December 2026", "2026-12-01T03:00:00Z"],
      ["1 January 2027", "2027-01-01T03:00:00Z"],
      ["1 March 2028", "2028-03-01T12:00:00Z"],
    ])("shows each of 2026 and 2027 its own order on %s", async (_, today) => {
      vi.setSystemTime(new Date(today));
      const [ana] = await enterAll();
      await storeDraft(2026, OTHER);
      await storeDraft(2027, ORDER);
      for (const [year, names] of [
        ["2026", OTHER],
        ["2027", ORDER],
      ] as const) {
        const board = readBoard(await openBoard(ana, year));
        expect(board.heading).toBe(`Draft de ${year}`);
        expect(board.names[0]).toEqual(names);
      }
    });

    it('tells Bia "no draft" after Ana undoes it, then shows the new order', async () => {
      vi.setSystemTime(JUNE_2027); // `/` shows 2027
      const [ana, bia] = await enterAll();
      await storeDraft(2027, ORDER);
      expect(readBoard(await openBoard(bia, "2027")).names[0]).toEqual(ORDER);

      expect(await undo(ana, await shownDraft(ana))).toEqual({ problem: null });
      const undone = await openBoard(bia, "2027");
      expect(undone).toContain(`<p>${noDraft(2027)}</p>`);
      expect(undone).not.toContain("<ol");

      await storeDraft(2027, OTHER);
      expect(readBoard(await openBoard(bia, "2027")).names[0]).toEqual(OTHER);
    });
  });

  describe("edge cases of a stored draft", () => {
    it("keeps the four of a draft when one is replaced; the new one is not in it", async () => {
      const [ana] = await enterAll();
      await storeDraft(2027, ORDER);
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      const html = await openBoard(eva, "2027");
      expect(readBoard(html).names[0]).toEqual(ORDER);
      expect(html).not.toContain("Eva");
      // Bia's five turns, and hers only.
      expect(
        html.split(`${avatar.neutral}" aria-hidden="true">B<`),
      ).toHaveLength(6);
      expect(await openBoard(ana, "2027")).toBe(html);
    });

    it("shows the name of a later sign-in on the next load", async () => {
      const [ana] = await enterAll();
      await storeDraft(2027, ORDER);
      vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));
      await enter("Caio", { name: "Caetano" });
      const board = readBoard(await openBoard(ana, "2027"));
      expect(board.starter).toBe("Caetano");
      expect(board.names[1]).toEqual(["Bia", "Duda", "Ana", "Caetano"]);
    });
  });
});
