// Criteria 4 and 5 of docs/features/draft-undo.md: what is refused or fails,
// deleting nothing. The real sign-in, check, page, action and database.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { deleteSeason } from "@/lib/db/seasons";
import { addSeason, seasons, stored } from "@/testing/draft.harness";
import { confirm, enterAll, load } from "@/testing/draftPage.harness";
import {
  draftLogs,
  shownDraft,
  undo,
  undoButtons,
  undoForm,
} from "@/testing/draftUndo.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { undoDraftAction } from "./draftActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can lose an answer.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, deleteSeason: vi.fn(actual.deleteSeason) };
});
const { deleteSeason: remove } =
  await vi.importActual<typeof import("@/lib/db/seasons")>("@/lib/db/seasons");

const [ANA] = FRIENDS;
const DONE_UNDO = { problem: null };
const REFUSED = { problem: "failed" };
const KEPT = { seasons: 1, players: 4 };
const MOMENT = "2026-06-15T12:00:00.000Z";

describe.skipIf(!testDatabaseUrl)("draft-undo: refused and failed", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date(MOMENT));
    vi.mocked(deleteSeason).mockReset().mockImplementation(remove);
  });

  /** Ana starts 2026 and has its order on screen. */
  async function started() {
    const browsers = await enterAll();
    await confirm(browsers[0], 2026);
    const [ana] = browsers;
    const draft = await shownDraft(ana);
    const userId = (await seasons())[0].startedByUserId;
    vi.mocked(revalidatePath).mockClear();
    return { ana, draft, userId };
  }

  const refusals = () =>
    draftLogs().filter((line) => line.event !== "draft_started");

  const refused = (userId: string, reason: string) => [
    { level: "warn", event: "draft_undo_refused", userId, reason },
  ];

  const playerIds = async () =>
    (await getDb().user.findMany()).map((user) => user.id);

  describe("criterion 4: refused, deleting nothing", () => {
    it("answers null to someone not signed in, and `/` then asks to sign in", async () => {
      const { draft } = await started();
      expect(await undo(new Map(), draft)).toStrictEqual(DONE_UNDO);
      expect(await stored()).toEqual(KEPT);
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(refusals()).toEqual([]);
      expect(await visit()).toContain("Entrar com o Google");
    });

    it("answers null to a friend removed from the list before confirming", async () => {
      const { ana, draft } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(ANA, "eva@example.com"));
      expect(await undo(ana, draft)).toStrictEqual(DONE_UNDO);
      expect(await stored()).toEqual(KEPT);
      expect(await load(ana)).toContain("Entrar com o Google");
    });

    it("refuses a stored season that `/` does not show", async () => {
      const { ana, userId } = await started();
      const hidden = await addSeason(2027, await playerIds());
      const asked = {
        year: 2027,
        startedAt: hidden.createdAt.toISOString(),
      };
      expect(await undo(ana, asked)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual({ seasons: 2, players: 8 });
      expect(refusals()).toEqual(refused(userId, "not_shown"));
    });

    it.each([2025, 2028])(
      "refuses the stored draft of %i, neither current nor next",
      async (year) => {
        const { ana, userId } = await started();
        const old = await addSeason(year, await playerIds());
        const asked = { year, startedAt: old.createdAt.toISOString() };
        expect(await undo(ana, asked)).toStrictEqual(REFUSED);
        expect(await stored()).toEqual({ seasons: 2, players: 8 });
        expect(refusals()).toEqual(refused(userId, "year_not_offered"));
      },
    );

    it("refuses on 1 December the current year, once both are started", async () => {
      vi.setSystemTime(new Date("2026-11-30T12:00:00Z"));
      const browsers = await enterAll();
      const [ana] = browsers;
      await addSeason(2026, await playerIds());
      const next = await addSeason(2027, await playerIds());
      const open = await shownDraft(ana);
      expect(open.year).toBe(2026);

      vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
      expect(await undo(ana, open)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual({ seasons: 2, players: 8 });
      expect(undoButtons(await load(ana))).toEqual([2027]);
      expect((await shownDraft(ana)).startedAt).toBe(
        next.createdAt.toISOString(),
      );
    });

    it("refuses last year's draft confirmed across midnight on 1 January", async () => {
      vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
      const [ana] = await enterAll();
      await addSeason(2026, await playerIds());
      const open = await shownDraft(ana);
      vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
      expect(await undo(ana, open)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual(KEPT);
      expect(await load(ana)).not.toContain("Desfazer");
    });

    const file = new Blob(["2026"]);
    // The right year and moment are stored: only the form is wrong.
    it.each<[string, (string | Blob)[], (right: string) => (string | Blob)[]]>([
      ["no year", [], (at) => [at]],
      ["a repeated year", ["2026", "2026"], (at) => [at]],
      ["an empty year", [""], (at) => [at]],
      ["a year padded with spaces", [" 2026 "], (at) => [at]],
      ["a year of two digits", ["26"], (at) => [at]],
      ["a year that is a file", [file], (at) => [at]],
      ["no startedAt", ["2026"], () => []],
      ["a repeated startedAt", ["2026"], (at) => [at, at]],
      ["an empty startedAt", ["2026"], () => [""]],
      ["a startedAt padded", ["2026"], (at) => [` ${at} `]],
      ["no milliseconds", ["2026"], () => ["2026-06-15T12:00:00Z"]],
      ["microseconds", ["2026"], (at) => [at.replace("Z", "000Z")]],
      ["an offset", ["2026"], (at) => [at.replace("Z", "+00:00")]],
      ["no time zone", ["2026"], (at) => [at.replace("Z", "")]],
      ["only a date", ["2026"], () => ["2026-06-15"]],
      ["an impossible date", ["2026"], () => ["2026-02-30T12:00:00.000Z"]],
      ["a number", ["2026"], (at) => [String(Date.parse(at))]],
      ["a word", ["2026"], () => ["now"]],
      ["a startedAt that is a file", ["2026"], (at) => [new Blob([at])]],
    ])("refuses a form with %s", async (_, years, moments) => {
      const { ana, draft, userId } = await started();
      useBrowser(ana);
      const sent = undoForm(years, moments(draft.startedAt));
      expect(await undoDraftAction(sent)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual(KEPT);
      expect(refusals()).toEqual(refused(userId, "bad_request"));
    });

    it.each([
      null,
      undefined,
      "2026",
      { year: "2026", startedAt: MOMENT },
      new URLSearchParams({ year: "2026", startedAt: MOMENT }),
    ])("refuses %j, which is not a form", async (sent) => {
      const { ana, userId } = await started();
      useBrowser(ana);
      expect(await undoDraftAction(sent as never)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual(KEPT);
      expect(refusals()).toEqual(refused(userId, "bad_request"));
    });

    it("logs none of the text that was sent", async () => {
      const { ana } = await started();
      useBrowser(ana);
      const text = "segredo@example.com";
      await undoDraftAction(undoForm([text], [text]));
      expect(JSON.stringify(refusals())).not.toContain("segredo");
      expect(refusals()).toHaveLength(1);
    });
  });

  describe("criterion 5: the database refuses or fails", () => {
    const sql = (text: string) => getDb().$executeRawUnsafe(text);
    afterEach(async () => {
      await sql("DROP TRIGGER IF EXISTS blocked ON season_players");
      await sql("DROP FUNCTION IF EXISTS blocked()");
    });

    it("keeps the season and four players, answers failed and logs ids and the year", async () => {
      const { ana, draft, userId } = await started();
      const before = await seasons();
      // As a pick would: the cascade to the third player is refused.
      await sql(`CREATE FUNCTION blocked() RETURNS trigger LANGUAGE plpgsql
        AS $$ BEGIN
          IF OLD.position = 3 THEN RAISE EXCEPTION 'blocked'; END IF;
          RETURN OLD;
        END $$`);
      await sql(`CREATE TRIGGER blocked BEFORE DELETE ON season_players
        FOR EACH ROW EXECUTE FUNCTION blocked()`);

      expect(await undo(ana, draft)).toStrictEqual(REFUSED);

      expect(await seasons()).toEqual(before);
      expect(await stored()).toEqual(KEPT);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(refusals()).toEqual([
        expect.objectContaining({
          level: "error",
          event: "draft_undo_failed",
          userId,
          year: 2026,
        }),
      ]);
      // The error's own text, which can quote values, is not logged.
      expect(JSON.stringify(refusals())).not.toContain("blocked");
    });

    it("answers failed when the answer is lost, and null on a new attempt", async () => {
      const { ana, draft } = await started();
      vi.mocked(deleteSeason).mockImplementationOnce(async (year, at) => {
        await remove(year, at);
        throw new Error("connection lost");
      });
      expect(await undo(ana, draft)).toStrictEqual(REFUSED);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
      expect(await undo(ana, draft)).toStrictEqual(DONE_UNDO);
    });
  });
});
