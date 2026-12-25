// Criterion 4 of docs/features/pick-correction.md, step 2 of "The request": a
// malformed request saves nothing. The real sign-in, check, action and
// database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveCorrection } from "@/lib/db/picks";
import type { DraftId } from "@/lib/draft/draftState";
import { formOf } from "@/testing/draftPick.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  correct,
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

const FAILED = { problem: "failed" };

describe.skipIf(!testDatabaseUrl)("pick-correction: malformed requests", () => {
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

  describe("step 2: a malformed request", () => {
    type Fields = Parameters<typeof formOf>[0];
    const file = new Blob(["1"]);
    const without = (good: Record<string, string>, field: string) =>
      Object.fromEntries(Object.entries(good).filter(([key]) => key !== field));
    const goodFields = (draft: DraftId) => ({
      year: "2027",
      startedAt: draft.startedAt,
      number: "1",
      current: "Pele",
      name: "Pelé",
    });

    // Each changes one field of Caio's good request.
    it.each<[string, (good: Record<string, string>) => Fields]>([
      ["no year", (g) => without(g, "year")],
      ["no startedAt", (g) => without(g, "startedAt")],
      ["no number", (g) => without(g, "number")],
      ["no current", (g) => without(g, "current")],
      ["no name", (g) => without(g, "name")],
      ["a repeated year", (g) => ({ ...g, year: [g.year, g.year] })],
      [
        "a repeated startedAt",
        (g) => ({ ...g, startedAt: [g.startedAt, g.startedAt] }),
      ],
      ["a repeated number", (g) => ({ ...g, number: ["1", "1"] })],
      ["a repeated current", (g) => ({ ...g, current: ["Pele", "Pele"] })],
      ["a repeated name", (g) => ({ ...g, name: ["Pelé", "Gal"] })],
      ["a year that is a file", (g) => ({ ...g, year: file })],
      ["a startedAt that is a file", (g) => ({ ...g, startedAt: file })],
      ["a number that is a file", (g) => ({ ...g, number: file })],
      ["a current that is a file", (g) => ({ ...g, current: file })],
      ["a name that is a file", (g) => ({ ...g, name: file })],
      ["a year before 2000", (g) => ({ ...g, year: "1999" })],
      ["a year after 2100", (g) => ({ ...g, year: "2101" })],
      ["turn 0", (g) => ({ ...g, number: "0" })],
      ["turn 21", (g) => ({ ...g, number: "21" })],
      ["a padded turn", (g) => ({ ...g, number: " 1" })],
      ["only a date", (g) => ({ ...g, startedAt: "2027-06-15" })],
      ["an empty name", (g) => ({ ...g, name: "" })],
      ["a name of punctuation only", (g) => ({ ...g, name: "..." })],
      ["a name of 81 characters", (g) => ({ ...g, name: "a".repeat(81) })],
    ])("answers failed to %s", async (_, change) => {
      const { friends, draft, before } = await started();
      useBrowser(friends.Caio);
      const sent = formOf(change(goodFields(draft)));
      expect(await correctAction(sent)).toStrictEqual(FAILED);
      expect(await records()).toStrictEqual(before);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(correctionLogs()).toStrictEqual(
        await refused("Caio", "bad_request"),
      );
    });

    it.each([null, undefined, "2027", { year: "2027" }, new URLSearchParams()])(
      "answers failed to %j, which is not a form",
      async (sent) => {
        const { friends, before } = await started();
        useBrowser(friends.Caio);
        expect(await correctAction(sent as never)).toStrictEqual(FAILED);
        expect(await records()).toStrictEqual(before);
        expect(correctionLogs()).toStrictEqual(
          await refused("Caio", "bad_request"),
        );
      },
    );

    it("comes before the draft is looked for", async () => {
      const { friends } = await started();
      const gone = { year: 2030, startedAt: "2027-01-01T00:00:00.000Z" };
      expect(await correct(friends.Caio, gone, 1, "Pele", "...")).toStrictEqual(
        FAILED,
      );
    });
  });
});
