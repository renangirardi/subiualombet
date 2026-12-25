// Criterion 4 of docs/features/pick-correction.md: steps 1, 3 to 7 and 9 of "The
// request", saving nothing (step 2 is in pickCorrectionRequests.db.test.ts, step
// 8 in pickCorrection.db.test.ts). The real sign-in, check, page, action and
// database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { saveCorrection } from "@/lib/db/picks";
import type { DraftId } from "@/lib/draft/draftState";
import { openBoard } from "@/testing/draftBoard.harness";
import { enter } from "@/testing/draftPage.harness";
import { addDraft, draftOf2027, pick } from "@/testing/draftPick.harness";
import { shownDraft, undo } from "@/testing/draftUndo.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import {
  buttonsOf,
  correct,
  correctionForm,
  correctionLogs,
  draftWith,
  idOf,
  records,
} from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { correctAction } from "./draftActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a save.
vi.mock("@/lib/db/picks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/picks")>();
  return { ...actual, saveCorrection: vi.fn(actual.saveCorrection) };
});
const { saveCorrection: save } =
  await vi.importActual<typeof import("@/lib/db/picks")>("@/lib/db/picks");

const [, BIA] = FRIENDS;
const SAVED = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };
const CHANGED = { problem: "changed" };
const PAGE = "/seasons/2027/draft";

describe.skipIf(!testDatabaseUrl)("pick-correction: refusals", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(saveCorrection).mockReset().mockImplementation(save);
  });

  /** Caio's turn 1 is "Pele" and Ana's turn 2 is "Zico"; nothing else yet. */
  async function started() {
    const world = await draftWith(["Pele", "Zico"]);
    const before = await records();
    vi.mocked(revalidatePath).mockClear();
    return { ...world, before };
  }

  const refused = async (name: string, reason: string) => [
    {
      level: "warn",
      event: "draft_correction_refused",
      userId: await idOf(name),
      reason,
    },
  ];

  describe("step 1: not signed in, or no longer listed", () => {
    it("answers null to someone not signed in, who is sent to `/`", async () => {
      const { draft, before } = await started();
      expect(await correct(new Map(), draft, 1, "Pele", "Pelé")).toStrictEqual(
        SAVED,
      );
      expect(await records()).toStrictEqual(before);
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(correctionLogs()).toEqual([]);
      expect(await visit()).toContain("Entrar com o Google");
    });

    it("answers null to the author removed from the list, even with a malformed form", async () => {
      const { friends, draft, before } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace("caio@", "eva@"));
      useBrowser(friends.Caio);
      expect(await correctAction(new FormData())).toStrictEqual(SAVED);
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      ).toStrictEqual(SAVED);
      expect(await records()).toStrictEqual(before);
      expect(correctionLogs()).toEqual([]);
    });
  });

  describe("step 3: that draft is gone", () => {
    it.each<[string, (draft: DraftId) => DraftId]>([
      ["a year with no draft", (d) => ({ ...d, year: 2030 })],
      [
        "another startedAt",
        (d) => ({
          ...d,
          startedAt: new Date(Date.parse(d.startedAt) + 1).toISOString(),
        }),
      ],
    ])("answers undone to %s, logging nothing", async (_, change) => {
      const { friends, draft, before } = await started();
      const asked = change(draft);
      expect(
        await correct(friends.Caio, asked, 1, "Pele", "Pelé"),
      ).toStrictEqual(UNDONE);
      expect(await records()).toStrictEqual(before);
      expect(revalidatePath).toHaveBeenCalledWith(
        `/seasons/${asked.year}/draft`,
      );
      expect(correctionLogs()).toEqual([]);
    });

    it("answers undone to a page of a draft since replaced, leaving the new one untouched", async () => {
      const { friends, draft: old } = await draftOf2027();
      const shown = await shownDraft(friends.Ana);
      await undo(friends.Ana, shown);
      vi.setSystemTime(Date.now() + 60_000);
      await pick(friends.Caio, await addDraft(2027), 1, "Pele");
      const before = await records();
      expect(await correct(friends.Caio, old, 1, "Pele", "Pelé")).toStrictEqual(
        UNDONE,
      );
      expect(await records()).toStrictEqual(before);
    });
  });

  describe("step 4: not one of the four", () => {
    it("answers failed to a friend who replaced another after the draw, even for the saved name", async () => {
      const { draft, before } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      expect(await correct(eva, draft, 1, "Pele", "Pele")).toStrictEqual(
        FAILED,
      );
      expect(await records()).toStrictEqual(before);
      expect(correctionLogs()).toStrictEqual(
        await refused("Eva", "not_a_player"),
      );
    });
  });

  describe("step 5: the turn has no pick, or it is another friend's", () => {
    it.each<[string, string, number, string, string]>([
      ["Ana correcting Caio's turn", "Ana", 1, "Pele", "Pelé"],
      ["Ana sending Caio's saved name", "Ana", 1, "Pele", "Pele"],
      ["a turn of her own with no pick", "Ana", 7, "Zico", "Zicó"],
      ["another friend's turn with no pick", "Ana", 20, "Zico", "Zicó"],
    ])("answers failed to %s", async (_, friend, number, current, name) => {
      const { friends, draft, before } = await started();
      expect(
        await correct(friends[friend], draft, number, current, name),
      ).toStrictEqual(FAILED);
      expect(await records()).toStrictEqual(before);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(correctionLogs()).toStrictEqual(
        await refused(friend, "not_own_pick"),
      );
    });

    it("refuses a correction sent after another friend signed in on the same browser", async () => {
      const { friends, draft, before } = await started();
      const board = await openBoard(friends.Caio, "2027");
      expect(buttonsOf(board)).toEqual([[1, "Corrigir Pele"]]);
      // Caio's page is still open; the browser's cookies are now Duda's.
      useBrowser(friends.Duda);
      const form = correctionForm(draft, 1, "Pele", "Pelé");
      expect(await correctAction(form)).toStrictEqual(FAILED);
      expect(await records()).toStrictEqual(before);
    });
  });

  describe("steps 6 and 7: an older page", () => {
    /** Caio's two tabs showed "Pele"; one of them saved "Pelé". */
    async function oneTabSaved() {
      const world = await started();
      const { friends, draft } = world;
      await correct(friends.Caio, draft, 1, "Pele", "Pelé");
      vi.mocked(saveCorrection).mockClear();
      vi.mocked(console.info).mockClear();
      return { ...world, before: await records() };
    }

    it.each([
      ["still sends the old name as current", "Pele"],
      ["sends any current", "Gal"],
    ])(
      "answers null to a repeat of the saved name that %s, saving nothing",
      async (_, current) => {
        const { friends, draft, before } = await oneTabSaved();
        expect(
          await correct(friends.Caio, draft, 1, current, "  Pelé "),
        ).toStrictEqual(SAVED);
        expect(await records()).toStrictEqual(before);
        expect(saveCorrection).not.toHaveBeenCalled();
        expect(correctionLogs()).toEqual([]);
      },
    );

    it("answers changed to the other tab, keeps the newer name, and saves from there", async () => {
      const { friends, draft, before } = await oneTabSaved();
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelê"),
      ).toStrictEqual(CHANGED);
      expect(await records()).toStrictEqual(before);
      expect(correctionLogs()).toEqual([]);
      expect(
        await correct(friends.Caio, draft, 1, "Pelé", "Pelê"),
      ).toStrictEqual(SAVED);
      expect((await records())[0].name).toBe("Pelê");
    });

    it.each(["pelé", "Pele", "Pelé ", ""])(
      "answers changed when the current sent, %j, is not exactly the saved name",
      async (current) => {
        const { friends, draft, before } = await oneTabSaved();
        expect(
          await correct(friends.Caio, draft, 1, current, "Edson"),
        ).toStrictEqual(CHANGED);
        expect(await records()).toStrictEqual(before);
      },
    );

    it("comes before the name: a stale page asking for a taken name is changed", async () => {
      const { friends, draft } = await oneTabSaved();
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Zico"),
      ).toStrictEqual(CHANGED);
    });
  });

  describe("step 9: what was read in step 3 changes before the save", () => {
    const beforeTheSave = (act: () => Promise<unknown>) =>
      vi.mocked(saveCorrection).mockImplementationOnce(async (asked) => {
        await act();
        return save(asked);
      });

    it("answers undone and leaves the new draft alone when another replaces it", async () => {
      const { friends, draft } = await started();
      beforeTheSave(async () => {
        await getDb().pick.deleteMany();
        await getDb().season.deleteMany();
        vi.setSystemTime(Date.now() + 60_000);
        await pick(friends.Caio, await addDraft(2027), 1, "Pele");
        useBrowser(friends.Caio);
      });
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      ).toStrictEqual(UNDONE);
      expect((await records()).map((row) => row.name)).toEqual(["Pele"]);
    });

    it("answers changed, overwriting nothing, when the name changes", async () => {
      const { friends, draft } = await started();
      beforeTheSave(() =>
        getDb().pick.updateMany({
          where: { number: 1 },
          data: { name: "Edson", normalizedName: "edson" },
        }),
      );
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      ).toStrictEqual(CHANGED);
      expect((await records())[0].name).toBe("Edson");
      expect(correctionLogs()).toEqual([]);
    });

    it("answers failed when the pick is deleted", async () => {
      const { friends, draft } = await started();
      beforeTheSave(() => getDb().pick.deleteMany({ where: { number: 1 } }));
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      ).toStrictEqual(FAILED);
      expect(correctionLogs()).toStrictEqual(
        await refused("Caio", "not_own_pick"),
      );
    });

    it("answers name_taken when the database refuses a name taken meanwhile", async () => {
      const { friends, draft } = await started();
      beforeTheSave(() =>
        getDb().pick.updateMany({
          where: { number: 2 },
          data: { name: "Gal", normalizedName: "gal" },
        }),
      );
      expect(
        await correct(friends.Caio, draft, 1, "Pele", "Gal"),
      ).toStrictEqual({ problem: "name_taken" });
      expect((await records())[0].name).toBe("Pele");
      expect(revalidatePath).toHaveBeenCalledWith(PAGE);
      expect(correctionLogs()).toEqual([]);
    });
  });
});
