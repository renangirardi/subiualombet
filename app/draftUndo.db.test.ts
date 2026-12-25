// Criteria 1 to 3 of docs/features/draft-undo.md, end to end over a real
// Postgres: the real sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { deleteSeason } from "@/lib/db/seasons";
import type { DraftId } from "@/lib/draft/draftState";
import { addSeason, seasons, stored } from "@/testing/draft.harness";
import {
  DONE,
  confirm,
  enter,
  enterAll,
  load,
  read,
} from "@/testing/draftPage.harness";
import {
  draftLogs,
  shownDraft,
  undo,
  undoButtons,
} from "@/testing/draftUndo.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can hold a deletion back.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, deleteSeason: vi.fn(actual.deleteSeason) };
});
const { deleteSeason: remove } =
  await vi.importActual<typeof import("@/lib/db/seasons")>("@/lib/db/seasons");

const [, BIA] = FRIENDS;
const DONE_UNDO = { problem: null };
const REPLACED = { problem: "replaced" };
const JUNE = new Date("2026-06-15T12:00:00Z");

/** Holds the next deletion until the test lets it run. */
function holdDeletion() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const reached = vi.fn();
  vi.mocked(deleteSeason).mockImplementationOnce(async (year, createdAt) => {
    reached();
    await gate;
    return remove(year, createdAt);
  });
  return { release, reached };
}

const aMinuteLater = () => vi.setSystemTime(Date.now() + 60_000);

describe.skipIf(!testDatabaseUrl)("draft-undo", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(JUNE);
    vi.mocked(deleteSeason).mockReset().mockImplementation(remove);
    vi.mocked(revalidatePath).mockClear();
  });

  const playerIds = async () =>
    (await getDb().user.findMany({ orderBy: { email: "asc" } })).map(
      (user) => user.id,
    );

  /** Ana starts 2026; every browser has the same draft on screen. */
  async function started() {
    const browsers = await enterAll();
    await confirm(browsers[0], 2026);
    const draft = await shownDraft(browsers[1]);
    return { browsers, draft };
  }

  describe("criterion 1: offered with the order", () => {
    it("shows each of the four one button naming the year, whoever started", async () => {
      const browsers = await enterAll();
      await confirm(browsers[2], 2027);
      for (const browser of browsers) {
        const html = await load(browser);
        expect(read(html).order).toEqual([2027]);
        expect(undoButtons(html)).toEqual([2027]);
      }
    });

    it("shows no button with no order", async () => {
      const browsers = await enterAll();
      for (const browser of browsers) {
        expect(await load(browser)).not.toContain("Desfazer");
      }
    });

    it("hands down when the draft was saved, to the millisecond", async () => {
      const { browsers, draft } = await started();
      const [season] = await seasons();
      expect(draft).toEqual({
        year: 2026,
        startedAt: season.createdAt.toISOString(),
      });
      expect(await shownDraft(browsers[3])).toEqual(draft);
    });

    it("keeps the button on this year's order above next year's start on 1 December", async () => {
      vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
      const [ana] = await enterAll();
      await addSeason(2026, await playerIds());
      const html = await load(ana);
      expect(undoButtons(html)).toEqual([2026]);
      expect(read(html).button).toEqual([2027]);
      expect(html.indexOf("Desfazer o sorteio de 2026")).toBeLessThan(
        html.indexOf("Sortear a ordem de 2027"),
      );
    });

    it("keeps next year's button on 1 January, when it becomes the current year's", async () => {
      vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
      const [ana] = await enterAll();
      await addSeason(2027, await playerIds());
      expect(undoButtons(await load(ana))).toEqual([2027]);
    });
  });

  describe("criterion 2: confirm, then undo", () => {
    it("deletes the season and its four players, keeping the four records", async () => {
      const { browsers, draft } = await started();
      const users = await getDb().user.findMany({ orderBy: { id: "asc" } });
      vi.mocked(revalidatePath).mockClear();
      expect(await undo(browsers[1], draft)).toStrictEqual(DONE_UNDO);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
      expect(await getDb().user.findMany({ orderBy: { id: "asc" } })).toEqual(
        users,
      );
      expect(revalidatePath).toHaveBeenCalledWith("/");
    });

    // In June 2026 the suggested year is 2026 and the other one 2027.
    it.each([
      {
        row: "the suggested year's order, the other not started",
        stored: [2026],
        shown: 2026,
        order: [],
        radios: [2026, 2027],
        preselected: [2026],
      },
      {
        row: "the suggested year's order, the other started",
        stored: [2026, 2027],
        shown: 2026,
        order: [2027],
        radios: [],
        preselected: [],
      },
      {
        row: "the other year's order",
        stored: [2027],
        shown: 2027,
        order: [],
        radios: [2026, 2027],
        preselected: [2026],
      },
    ])("after undoing $row, shows all four the table's row", async (row) => {
      const browsers = await enterAll();
      const ids = await playerIds();
      for (const year of row.stored) await addSeason(year, ids);
      const draft = await shownDraft(browsers[0]);
      expect(draft.year).toBe(row.shown);

      expect(await undo(browsers[0], draft)).toEqual(DONE_UNDO);

      expect((await seasons()).map((season) => season.year)).toEqual(
        row.stored.filter((year) => year !== row.shown),
      );
      for (const browser of browsers) {
        const page = read(await load(browser));
        expect(page.order).toEqual(row.order);
        expect(page.radios).toEqual(row.radios);
        expect(page.checked).toEqual(row.preselected);
        expect(page.button).toEqual([2026]);
        expect(undoButtons(await load(browser))).toEqual(row.order);
      }
    });

    it("shows who is missing in place of the start when a friend has no record", async () => {
      const { browsers, draft } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      expect(await undo(browsers[0], draft)).toEqual(DONE_UNDO);
      const html = await load(browsers[0]);
      expect(html).toContain("<p>Falta 1 amigo.</p>");
      expect(html).not.toContain("Sortear a ordem");
      expect(html).not.toContain("Desfazer");
    });

    it("saves a season with a later startedAt when the year is started again", async () => {
      const { browsers, draft } = await started();
      await undo(browsers[0], draft);
      aMinuteLater();
      expect(await confirm(browsers[0], 2026)).toEqual(DONE);
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      const again = await shownDraft(browsers[0]);
      expect(Date.parse(again.startedAt)).toBeGreaterThan(
        Date.parse(draft.startedAt),
      );
    });

    it("lets a friend who replaced another after the start undo it", async () => {
      const { draft } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      expect(undoButtons(await load(eva))).toEqual([2026]);
      expect(await undo(eva, draft)).toEqual(DONE_UNDO);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
    });
  });

  describe("criterion 3: never a newer draft", () => {
    async function twoWithTheSameDraft() {
      const { browsers, draft } = await started();
      const [ana, bia] = browsers;
      return { ana, bia, draft };
    }

    async function restarted(ana: Browser, draft: DraftId) {
      await undo(ana, draft);
      aMinuteLater();
      await confirm(ana, 2026);
      return seasons();
    }

    it("deletes once and answers null to both who undo at once", async () => {
      const { ana, bia, draft } = await twoWithTheSameDraft();
      const first = holdDeletion();
      const second = holdDeletion();
      const answers = [undo(ana, draft), undo(bia, draft)];
      await vi.waitFor(() => {
        expect(first.reached).toHaveBeenCalled();
        expect(second.reached).toHaveBeenCalled();
      });
      first.release();
      second.release();
      expect(await Promise.all(answers)).toEqual([DONE_UNDO, DONE_UNDO]);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
      const undone = draftLogs().filter((l) => l.event === "draft_undone");
      expect(undone).toHaveLength(1);
    });

    it("answers null and changes nothing when the other already undid it", async () => {
      const { ana, bia, draft } = await twoWithTheSameDraft();
      await undo(ana, draft);
      vi.mocked(deleteSeason).mockClear();
      expect(await undo(bia, draft)).toStrictEqual(DONE_UNDO);
      expect(deleteSeason).not.toHaveBeenCalled();
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
    });

    it("answers replaced and keeps the new draft when the year was started again", async () => {
      const { ana, bia, draft } = await twoWithTheSameDraft();
      const fresh = await restarted(ana, draft);
      expect(await undo(bia, draft)).toStrictEqual(REPLACED);
      expect(await seasons()).toEqual(fresh);
    });

    it("answers replaced when a deletion held back past its checks finds a newer draft", async () => {
      const { ana, bia, draft } = await twoWithTheSameDraft();
      const held = holdDeletion();
      const answer = undo(bia, draft);
      await vi.waitFor(() => expect(held.reached).toHaveBeenCalled());
      const fresh = await restarted(ana, draft);
      held.release();
      expect(await answer).toStrictEqual(REPLACED);
      expect(await seasons()).toEqual(fresh);
      // Bia's undo logs nothing: one undo, Ana's, and two starts.
      expect(draftLogs().map((line) => line.event)).toEqual([
        "draft_started",
        "draft_undone",
        "draft_started",
      ]);
    });

    it("leaves no season when a start of the year arrives while its undo is on its way", async () => {
      const { ana, bia, draft } = await twoWithTheSameDraft();
      const held = holdDeletion();
      const answer = undo(ana, draft);
      await vi.waitFor(() => expect(held.reached).toHaveBeenCalled());
      expect(await confirm(bia, 2026)).toEqual(DONE);
      held.release();
      expect(await answer).toEqual(DONE_UNDO);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
    });
  });
});
