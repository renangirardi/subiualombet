// Criterion 5 of docs/features/pick-correction.md: every row of "Requests that
// cross", with the first transaction held open until the second waits on it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pick } from "@/testing/draftPick.harness";
import { draftLogs } from "@/testing/draftUndo.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import {
  correct,
  correctionLogs,
  draftWith,
  records,
} from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const TAKEN = { problem: "name_taken" };
const CHANGED = { problem: "changed" };

describe.skipIf(!testDatabaseUrl)("pick-correction: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  });
  afterEach(releaseHolds);

  /** Caio's turn 1 is "Pele" and Ana's turn 2 "Zico": turn 3 is Duda's. */
  async function started() {
    const world = await draftWith(["Pele", "Zico"]);
    vi.mocked(console.info).mockClear();
    return world;
  }

  const stored = async () => (await records()).map((row) => row.name);
  const events = () => draftLogs().map((line) => line.event);

  it("a correction to Gal, then another friend's new pick Gal: the correction, and name_taken", async () => {
    const { friends, draft } = await started();
    await holdEach("AFTER", "UPDATE ON picks");
    const answers = await inOrder(
      () => correct(friends.Caio, draft, 1, "Pele", "Gal"),
      () => pick(friends.Duda, draft, 3, "Gal"),
    );
    expect(answers).toStrictEqual([SAVED, TAKEN]);
    expect(await stored()).toEqual(["Gal", "Zico"]);
    expect(events()).toEqual(["draft_correction_saved"]);
  });

  it("a new pick Gal, then another friend's correction to Gal: the pick, and name_taken", async () => {
    const { friends, draft } = await started();
    await holdEach("AFTER", "INSERT ON picks");
    const answers = await inOrder(
      () => pick(friends.Duda, draft, 3, "Gal"),
      () => correct(friends.Caio, draft, 1, "Pele", "Gal"),
    );
    expect(answers).toStrictEqual([SAVED, TAKEN]);
    expect(await stored()).toEqual(["Pele", "Zico", "Gal"]);
    expect(events()).toEqual(["draft_pick_saved"]);
  });

  it("two friends correct to Gal: the first, and name_taken", async () => {
    const { friends, draft } = await started();
    await holdEach("AFTER", "UPDATE ON picks");
    const answers = await inOrder(
      () => correct(friends.Caio, draft, 1, "Pele", "Gal"),
      () => correct(friends.Ana, draft, 2, "Zico", "Gal"),
    );
    expect(answers).toStrictEqual([SAVED, TAKEN]);
    expect(await stored()).toEqual(["Gal", "Zico"]);
    expect(events()).toEqual(["draft_correction_saved"]);
  });

  it("turn 1 corrected twice to two names: the first, and changed", async () => {
    const { friends, draft } = await started();
    await holdEach("AFTER", "UPDATE ON picks");
    const answers = await inOrder(
      () => correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      () => correct(friends.Caio, draft, 1, "Pele", "Pelê"),
    );
    expect(answers).toStrictEqual([SAVED, CHANGED]);
    expect(await stored()).toEqual(["Pelé", "Zico"]);
    expect(events()).toEqual(["draft_correction_saved"]);
  });

  it("turn 1 corrected twice to the same name: the first, and null, with one save and one line", async () => {
    const { friends, draft } = await started();
    await holdEach("AFTER", "UPDATE ON picks");
    const answers = await inOrder(
      () => correct(friends.Caio, draft, 1, "Pele", "Pelé"),
      () => correct(friends.Caio, draft, 1, "Pele", "Pelé"),
    );
    expect(answers).toStrictEqual([SAVED, SAVED]);
    expect(await stored()).toEqual(["Pelé", "Zico"]);
    expect(correctionLogs()).toHaveLength(1);
    expect(events()).toEqual(["draft_correction_saved"]);
  });

  // Edge case "Two friends exchanging names": each name is still the other
  // pick's when they are decided, so at most one could ever be saved.
  it("two friends exchanging names at once: neither is saved, both name_taken", async () => {
    const { friends, draft } = await started();
    const answers = await Promise.all([
      correct(friends.Caio, draft, 1, "Pele", "Zico"),
      correct(friends.Ana, draft, 2, "Zico", "Pele"),
    ]);
    expect(answers).toStrictEqual([TAKEN, TAKEN]);
    expect(await stored()).toEqual(["Pele", "Zico"]);
  });
});
