// Criteria 5 and 6 of docs/features/draft-board.md over a real Postgres: who
// is let in, what is never asked for them, and what is sent.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { findSeasons } from "@/lib/db/seasons";
import {
  draftPage,
  openBoard,
  readBoard,
  storeDraft,
} from "@/testing/draftBoard.harness";
import { enterAll } from "@/testing/draftPage.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  redirectOf,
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

describe.skipIf(!testDatabaseUrl)("draft-board: access and privacy", () => {
  useTestDatabase();
  setUpSignInWorld();
  let browsers: Browser[];
  beforeEach(async () => {
    browsers = await enterAll();
    await storeDraft(2027, ORDER);
    vi.mocked(findSeasons).mockClear();
  });

  describe.each([
    ["someone not signed in", () => new Map<string, string>()],
    [
      "a friend removed from the list",
      () => {
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
        return browsers[1];
      },
    ],
  ])("criterion 5: %s", (_, visitor) => {
    it.each([
      ["a year with a draft", "2027"],
      ["a year without one", "2028"],
      ["an invalid address", "abc"],
    ])(
      "is sent to `/` from %s, with no query for a draft",
      async (__, year) => {
        const browser = visitor();
        const to = await redirectOf(async () => {
          await draftPage(browser, year);
        });
        expect(to).toBe("/");
        expect(findSeasons).not.toHaveBeenCalled();
      },
    );
  });

  describe("criterion 6: private", () => {
    it("sends no email and no record id, in the markup or the props", async () => {
      const db = getDb();
      const ids = [
        ...(await db.user.findMany()),
        ...(await db.season.findMany()),
        ...(await db.seasonPlayer.findMany()),
      ].map((row) => row.id);
      expect(ids).toHaveLength(9);
      const tree = await draftPage(browsers[0], "2027");
      const sent =
        (await openBoard(browsers[0], "2027")) + JSON.stringify(tree);
      // The board and its props are there to be searched.
      expect(readBoard(sent).names).toHaveLength(5);
      expect(sent).toContain('"players":[');
      expect(sent).not.toContain("@");
      for (const id of ids) expect(sent).not.toContain(id);
    });

    it("logs nothing when the board is opened", async () => {
      logged.length = 0;
      await openBoard(browsers[0], "2027");
      expect(findSeasons).toHaveBeenCalledTimes(1);
      expect(logged).toEqual([]);
    });
  });
});
