// Criterion 6 of docs/features/draft-undo.md: what reaches the browser and the
// log. The real sign-in, check, page, action and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { seasons } from "@/testing/draft.harness";
import { NAMES, confirm, enterAll, load } from "@/testing/draftPage.harness";
import { draftLogs, shownDraft, undo } from "@/testing/draftUndo.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe.skipIf(!testDatabaseUrl)("draft-undo criterion 6: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  async function recordIds(): Promise<string[]> {
    const db = getDb();
    const rows = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.seasonPlayer.findMany()),
    ];
    return rows.map((row) => row.id);
  }

  /** The HTML, and every prop the server hands down, for client code too. */
  async function sent(browser: Browser): Promise<string> {
    const html = await load(browser);
    const tree = await HomePage({ searchParams: Promise.resolve({}) });
    return html + JSON.stringify(tree);
  }

  function expectPrivate(text: string, ids: string[]) {
    expect(text).not.toContain("@");
    for (const id of ids) expect(text).not.toContain(id);
  }

  it("sends for `/` with the undo, and after it, no email and no record id", async () => {
    const [ana] = await enterAll();
    await confirm(ana, 2026);
    const ids = await recordIds();
    const before = await sent(ana);
    expect(before).toContain("Desfazer o sorteio de 2026");
    expectPrivate(before, ids);
    await undo(ana, await shownDraft(ana));
    expectPrivate(await sent(ana), ids);
  });

  it("answers null, replaced and failed with `problem` alone", async () => {
    const [ana, bia] = await enterAll();
    await confirm(ana, 2026);
    const first = await shownDraft(ana);
    expect(await undo(ana, first)).toStrictEqual({ problem: null });
    vi.setSystemTime(Date.now() + 1);
    await confirm(ana, 2026);
    expect(await undo(bia, first)).toStrictEqual({ problem: "replaced" });
    const unknown = { year: 2030, startedAt: first.startedAt };
    expect(await undo(bia, unknown)).toStrictEqual({ problem: "failed" });
  });

  it("logs an undo with the friend's id, the season's id and the year only", async () => {
    const [, bia] = await enterAll();
    await confirm(bia, 2026);
    const [season] = await seasons();
    await undo(bia, await shownDraft(bia));
    const lines = draftLogs().filter((line) => line.event === "draft_undone");
    expect(lines).toEqual([
      {
        level: "info",
        event: "draft_undone",
        userId: season.startedByUserId,
        seasonId: season.id,
        year: 2026,
      },
    ]);
    for (const name of NAMES) {
      expect(JSON.stringify(lines)).not.toContain(name);
    }
  });
});
