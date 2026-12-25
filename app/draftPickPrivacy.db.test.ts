// Criterion 6 of docs/features/draft-picks.md: what reaches the browser and the
// log. The real sign-in, check, pages, actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftPage, openBoard } from "@/testing/draftBoard.harness";
import { NAMES, load } from "@/testing/draftPage.harness";
import {
  draftOf2027,
  pick,
  pickLogs,
  picks,
} from "@/testing/draftPick.harness";
import { shownDraft, undo } from "@/testing/draftUndo.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Their normalized forms, "zelia duncan" and "joao bosco", differ from them.
const FIRST = "Zélia Duncan";
const SECOND = "João Bosco";

describe.skipIf(!testDatabaseUrl)("draft-picks criterion 6: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  });

  async function recordIds(): Promise<string[]> {
    const db = getDb();
    const rows = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.seasonPlayer.findMany()),
      ...(await db.pick.findMany()),
    ];
    return rows.map((row) => row.id);
  }

  function expectPrivate(text: string, ids: string[]) {
    expect(text).not.toContain("@");
    expect(text).not.toContain("normalized");
    expect(text).not.toContain("zelia duncan");
    expect(text).not.toContain("joao bosco");
    for (const id of ids) expect(text).not.toContain(id);
  }

  async function started() {
    const world = await draftOf2027();
    await picks(world.friends, world.draft, [FIRST, SECOND]);
    return world;
  }

  it("sends for the board, markup and props, no email, record id or normalized name", async () => {
    const { friends } = await started();
    const ids = await recordIds();
    expect(ids).toHaveLength(11);
    for (const browser of [friends.Duda, friends.Caio]) {
      const tree = await draftPage(browser, "2027");
      const sent = (await openBoard(browser, "2027")) + JSON.stringify(tree);
      expect(sent).toContain(`"picks":["${FIRST}","${SECOND}"]`);
      expectPrivate(sent, ids);
    }
  });

  it("sends for `/` the order without any picked name", async () => {
    const { friends } = await started();
    const ids = await recordIds();
    const tree = await HomePage({ searchParams: Promise.resolve({}) });
    const sent = (await load(friends.Ana)) + JSON.stringify(tree);
    expect(sent).toContain('"hasPicks":true');
    expectPrivate(sent, ids);
    expect(sent).not.toContain(FIRST);
    expect(sent).not.toContain(SECOND);
  });

  it("answers every pick, and an undo after one, with `problem` alone", async () => {
    const { friends, draft } = await draftOf2027();
    const shown = await shownDraft(friends.Ana);
    const { Caio, Ana, Duda } = friends;
    const noYear = { ...draft, year: 2030 };
    const answers: unknown[] = [
      await pick(Caio, draft, 1, FIRST),
      await pick(Caio, draft, 1, FIRST),
      await pick(Ana, draft, 2, FIRST),
      await pick(Ana, draft, 1, SECOND),
      await pick(Ana, noYear, 2, SECOND),
      await pick(Duda, draft, 2, SECOND),
      await pick(new Map(), draft, 2, SECOND),
      await undo(Ana, shown),
    ];
    expect(answers).toStrictEqual([
      { problem: null },
      { problem: null },
      { problem: "name_taken" },
      { problem: "turn_over" },
      { problem: "undone" },
      { problem: "failed" },
      { problem: null },
      { problem: "picked" },
    ]);
  });

  it("logs a saved pick with the friend's id, the season's id, the year and the number only", async () => {
    await started();
    const db = getDb();
    const [season] = await db.season.findMany();
    const users = await db.user.findMany();
    const idOf = (name: string) => users.find((user) => user.name === name)!.id;
    expect(pickLogs()).toStrictEqual(
      ["Caio", "Ana"].map((name, index) => ({
        level: "info",
        event: "draft_pick_saved",
        userId: idOf(name),
        seasonId: season.id,
        year: 2027,
        number: index + 1,
      })),
    );
  });

  it("logs no picked name, friend's name or text sent, whatever the answer", async () => {
    const { friends, draft } = await started();
    const wrong: [Browser, number, string][] = [
      [friends.Duda, 3, FIRST],
      [friends.Ana, 3, SECOND],
      [friends.Duda, 1, SECOND],
      [friends.Duda, 3, `${SECOND} ${"x".repeat(90)}`],
    ];
    for (const [browser, number, name] of wrong) {
      await pick(browser, draft, number, name);
    }
    const lines = JSON.stringify(pickLogs());
    for (const text of [FIRST, SECOND, "zelia", "joao", "xxxx", ...NAMES]) {
      expect(lines).not.toContain(text);
    }
    expect(pickLogs().filter((l) => l.level === "warn")).toHaveLength(2);
  });
});
