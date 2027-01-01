// Criterion 4 of docs/features/extra-round-opening.md: cancelling a round with
// no pick, what it leaves alone, and every refusal. The real sign-in, check,
// page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cancelRoundAction } from "@/app/extraRoundActions";
import { getDb } from "@/lib/db/getDb";
import { addPicks } from "@/testing/captain.harness";
import { addDraft } from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import { signInAt } from "@/testing/extraRoundExample.harness";
import { useBrowser as switchTo } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  FEBRUARY_10,
  askCancelling,
  askOpening,
  cancelForm,
  dryWorld,
  fullWorld,
  openedAtOf,
  otherTables,
  roundLogs,
  roundMonths,
  saoPaulo,
  storedRounds,
  yearPage,
} from "@/testing/roundOpening.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const CHANGED = { problem: "changed" };

/** 10 February, with round 6 opened by Ana through the app. */
async function anaOpened() {
  const world = await dryWorld();
  await askOpening(world.friends.Ana, world.draft, 1);
  return { ...world, openedAt: await openedAtOf(6) };
}

describe.skipIf(!testDatabaseUrl)("extra-round-opening: cancelling", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(FEBRUARY_10);
    vi.mocked(revalidatePath).mockClear();
  });

  describe("extra-round-opening criterion 4: cancelling", () => {
    it("lets Caio cancel Ana's round 6, changing no row of any other table", async () => {
      const { friends, draft } = await fullWorld();
      await askOpening(friends.Ana, draft, 1);
      const before = await otherTables();
      vi.setSystemTime(saoPaulo("2027-02-10T14:00"));
      expect((await yearPage(friends.Caio)).open).toMatchObject({
        until: "2027-02-28",
      });
      expect(
        await askCancelling(friends.Caio, draft, 6, await openedAtOf(6)),
      ).toStrictEqual(DONE);
      expect(await storedRounds()).toStrictEqual([]);
      expect(await otherTables()).toStrictEqual(before);
    });

    it("offers January again the same day, and opening it gives number 6", async () => {
      const { friends, draft, openedAt } = await anaOpened();
      await askCancelling(friends.Caio, draft, 6, openedAt);
      expect((await yearPage(friends.Caio)).offer).toEqual({
        number: 6,
        month: 1,
        until: "2027-02-28",
      });
      vi.setSystemTime(saoPaulo("2027-02-10T13:00"));
      expect(await askOpening(friends.Caio, draft, 1)).toStrictEqual(DONE);
      expect(await roundMonths()).toEqual([[6, 1]]);
    });

    it("cancels on 1 March for good, and no longer offers January", async () => {
      await anaOpened();
      const now = saoPaulo("2027-03-01T00:00");
      const friends = await signInAt(now);
      const page = await yearPage(friends.Caio);
      expect(page.open).toMatchObject({ number: 6, month: 1, until: null });
      const { open } = page;
      const season = await getDb().season.findFirstOrThrow();
      const startedAt = season.createdAt.toISOString();
      const draft = { year: 2027, startedAt };
      expect(
        await askCancelling(friends.Caio, draft, 6, open!.openedAt),
      ).toStrictEqual(DONE);
      expect(await storedRounds()).toStrictEqual([]);
      expect(await askOpening(friends.Caio, draft, 1)).toStrictEqual({
        problem: "expired",
      });
      expect((await yearPage(friends.Caio)).offer?.month).toBe(2);
    });

    it("answers null to a repeated cancellation, and logs one", async () => {
      const { friends, draft, openedAt } = await anaOpened();
      await askCancelling(friends.Caio, draft, 6, openedAt);
      expect(
        await askCancelling(friends.Caio, draft, 6, openedAt),
      ).toStrictEqual(DONE);
      expect(roundLogs().map((line) => line.event)).toEqual([
        "extra_round_opened",
        "extra_round_cancelled",
      ]);
    });

    it("answers changed to that cancellation once the round was opened again, which stays", async () => {
      const { friends, draft, openedAt } = await anaOpened();
      await askCancelling(friends.Caio, draft, 6, openedAt);
      vi.setSystemTime(saoPaulo("2027-02-10T13:00"));
      await askOpening(friends.Bia, draft, 1);
      vi.mocked(revalidatePath).mockClear();
      expect(
        await askCancelling(friends.Caio, draft, 6, openedAt),
      ).toStrictEqual(CHANGED);
      expect((await storedRounds()).map((each) => each.by)).toEqual(["Bia"]);
      expect(revalidatePath).toHaveBeenCalledTimes(2);
    });

    it("has no cancel button once turn 21 is picked, and answers has_picks", async () => {
      const { friends, draft, openedAt } = await anaOpened();
      await addExtraPick(21, "Gal Costa", FEBRUARY_10);
      const page = await yearPage(friends.Caio);
      expect(page.says).toBeNull();
      expect(
        await askCancelling(friends.Caio, draft, 6, openedAt),
      ).toStrictEqual({ problem: "has_picks" });
      expect(await roundMonths()).toEqual([[6, 1]]);
    });

    it("cancels rounds 6 and 7 without picks only from the last one", async () => {
      const now = saoPaulo("2027-03-10T12:00");
      const { friends, draft } = await dryWorld({ now });
      await openExtraRound(6, 1);
      await openExtraRound(7, 2);
      const page = await yearPage(friends.Caio);
      expect(page.says!.filter((text) => /^Cancelar/.test(text))).toEqual([
        "Cancelar a rodada 7",
      ]);
      const six = await openedAtOf(6);
      expect(await askCancelling(friends.Caio, draft, 6, six)).toStrictEqual(
        CHANGED,
      );
      expect(await roundMonths()).toEqual([
        [6, 1],
        [7, 2],
      ]);
      const seven = await openedAtOf(7);
      expect(await askCancelling(friends.Caio, draft, 7, seven)).toStrictEqual(
        DONE,
      );
      expect(await askCancelling(friends.Caio, draft, 6, six)).toStrictEqual(
        DONE,
      );
      expect(await storedRounds()).toStrictEqual([]);
    });

    it.each([
      ["2027-12-31T23:59:59.999", DONE, 0],
      ["2028-01-01T00:00", { problem: "round_closed" }, 1],
    ])("at %s answers %j", async (local, answer, left) => {
      const friends = await signInAt(saoPaulo(local));
      const draft = await addDraft(2027);
      await addPicks(2027);
      await openExtraRound(6, 1);
      const openedAt = await openedAtOf(6);
      expect((await yearPage(friends.Caio)).open === undefined).toBe(left > 0);
      expect(
        await askCancelling(friends.Caio, draft, 6, openedAt),
      ).toStrictEqual(answer);
      expect(await storedRounds()).toHaveLength(left);
    });

    it("writes nothing when signed out", async () => {
      const { draft, openedAt } = await anaOpened();
      vi.mocked(revalidatePath).mockClear();
      switchTo(new Map());
      expect(
        await cancelRoundAction(cancelForm(draft, 6, openedAt)),
      ).toStrictEqual(DONE);
      expect(vi.mocked(revalidatePath).mock.calls).toEqual([["/"]]);
      expect(await storedRounds()).toHaveLength(1);
    });
  });
});
