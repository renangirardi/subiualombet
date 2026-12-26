// Criterion 3 of docs/features/captain-choice.md: what is refused, in the order
// of the Brief's "The request", saving nothing. The real sign-in, check, page,
// action and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findCaptainSeason, saveCaptain } from "@/lib/db/captains";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import {
  captainForm,
  captainLogs,
  chooseCaptain,
  draftWithPicks,
  setCaptain,
  storedCaptains,
} from "@/testing/captain.harness";
import { enter } from "@/testing/draftPage.harness";
import { addDraft, formOf, type Friends } from "@/testing/draftPick.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { captainAction } from "./captainActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a save.
vi.mock("@/lib/db/captains", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/captains")>();
  return {
    findCaptainSeason: vi.fn(actual.findCaptainSeason),
    saveCaptain: vi.fn(actual.saveCaptain),
  };
});
const real =
  await vi.importActual<typeof import("@/lib/db/captains")>(
    "@/lib/db/captains",
  );

const [, BIA] = FRIENDS;
const SAVED = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };

describe.skipIf(!testDatabaseUrl)(
  "captain-choice criterion 3: refusals",
  () => {
    useTestDatabase();
    setUpSignInWorld();
    beforeEach(() => {
      vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
      vi.mocked(saveCaptain).mockReset().mockImplementation(real.saveCaptain);
      vi.mocked(findCaptainSeason)
        .mockReset()
        .mockImplementation(real.findCaptainSeason);
      vi.mocked(revalidatePath).mockClear();
    });

    const userId = async (name: string) =>
      (
        await getDb().user.findUniqueOrThrow({
          where: { email: `${name.toLowerCase()}@example.com` },
        })
      ).id;

    const refused = async (name: string, reason: string) => [
      {
        level: "warn",
        event: "captain_refused",
        userId: await userId(name),
        reason,
      },
    ];

    async function expectNone() {
      expect(await storedCaptains()).toEqual([]);
      expect(saveCaptain).not.toHaveBeenCalled();
    }

    describe("criterion 3, step 1: not signed in, or no longer listed", () => {
      it("answers null to someone not signed in, who is sent to `/`", async () => {
        const { draft } = await draftWithPicks();
        expect(await chooseCaptain(new Map(), draft, 1)).toStrictEqual(SAVED);
        await expectNone();
        expect(revalidatePath).toHaveBeenCalledWith("/");
        expect(captainLogs()).toEqual([]);
        expect(await visit()).toContain("Entrar com o Google");
      });

      it("answers null to a removed friend, even with a malformed form", async () => {
        const { friends } = await draftWithPicks();
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
        useBrowser(friends.Bia);
        expect(await captainAction(new FormData())).toStrictEqual(SAVED);
        await expectNone();
        expect(captainLogs()).toEqual([]);
      });
    });

    describe("criterion 3, step 2: a malformed request", () => {
      type Good = Record<"year" | "startedAt" | "number", string>;
      type Fields = Parameters<typeof formOf>[0];
      const file = new Blob(["1"]);
      const without = (good: Good, field: string) =>
        Object.fromEntries(
          Object.entries(good).filter(([key]) => key !== field),
        );

      it.each<[string, (good: Good) => Fields]>([
        ["no year", (g) => without(g, "year")],
        ["no startedAt", (g) => without(g, "startedAt")],
        ["no number", (g) => without(g, "number")],
        ["a repeated year", (g) => ({ ...g, year: [g.year, g.year] })],
        [
          "a repeated startedAt",
          (g) => ({ ...g, startedAt: [g.startedAt, g.startedAt] }),
        ],
        ["a repeated number", (g) => ({ ...g, number: ["1", "1"] })],
        ["a year that is a file", (g) => ({ ...g, year: file })],
        ["a startedAt that is a file", (g) => ({ ...g, startedAt: file })],
        ["a number that is a file", (g) => ({ ...g, number: file })],
        ["a year before 2000", (g) => ({ ...g, year: "1999" })],
        ["a year after 2100", (g) => ({ ...g, year: "2101" })],
        ["a year of five digits", (g) => ({ ...g, year: "02027" })],
        ["turn 0", (g) => ({ ...g, number: "0" })],
        ["turn 21", (g) => ({ ...g, number: "21" })],
        ["a turn of three digits", (g) => ({ ...g, number: "001" })],
        ["a signed turn", (g) => ({ ...g, number: "+1" })],
        ["a decimal turn", (g) => ({ ...g, number: "1.0" })],
        ["a padded turn", (g) => ({ ...g, number: " 1" })],
        ["an empty turn", (g) => ({ ...g, number: "" })],
        ["only a date", (g) => ({ ...g, startedAt: "2027-06-15" })],
        [
          "a moment without milliseconds",
          (g) => ({ ...g, startedAt: "2027-06-15T12:00:00Z" }),
        ],
      ])("answers failed to %s", async (_, change) => {
        const { friends, draft } = await draftWithPicks();
        const good = {
          year: "2027",
          startedAt: draft.startedAt,
          number: "1",
        };
        useBrowser(friends.Caio);
        expect(await captainAction(formOf(change(good)))).toStrictEqual(FAILED);
        await expectNone();
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(captainLogs()).toStrictEqual(
          await refused("Caio", "bad_request"),
        );
      });

      it.each([
        null,
        undefined,
        "2027",
        { year: "2027" },
        new URLSearchParams(),
      ])("answers failed to %j, which is not a form", async (sent) => {
        const { friends } = await draftWithPicks();
        useBrowser(friends.Caio);
        expect(await captainAction(sent as never)).toStrictEqual(FAILED);
        await expectNone();
        expect(captainLogs()).toStrictEqual(
          await refused("Caio", "bad_request"),
        );
      });

      it("comes before the draft is looked for, and logs none of the text sent", async () => {
        const { friends } = await draftWithPicks();
        useBrowser(friends.Caio);
        const form = formOf({ year: "2030", number: "segredo@example.com" });
        expect(await captainAction(form)).toStrictEqual(FAILED);
        expect(logged.join()).not.toContain("segredo");
        expect(captainLogs()).toHaveLength(1);
        expect(findCaptainSeason).not.toHaveBeenCalled();
      });
    });

    describe("criterion 3, step 3: that draft is gone", () => {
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
        const { friends, draft } = await draftWithPicks();
        const asked = change(draft);
        expect(await chooseCaptain(friends.Caio, asked, 1)).toStrictEqual(
          UNDONE,
        );
        await expectNone();
        expect(revalidatePath).toHaveBeenCalledWith(`/seasons/${asked.year}`);
        expect(captainLogs()).toEqual([]);
      });

      async function replace(): Promise<DraftId> {
        const db = getDb();
        await db.pick.deleteMany();
        await db.season.deleteMany();
        vi.setSystemTime(Date.now() + 60_000);
        return addDraft(2027);
      }

      it("answers undone for a draft since replaced, saving nothing in the new one", async () => {
        const { friends, draft } = await draftWithPicks();
        await replace();
        expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(
          UNDONE,
        );
        await expectNone();
      });

      it("answers undone when the draft is replaced between the check and the save", async () => {
        const { friends, draft } = await draftWithPicks();
        vi.mocked(saveCaptain).mockImplementationOnce(async (asked) => {
          await replace();
          return real.saveCaptain(asked);
        });
        expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(
          UNDONE,
        );
        expect(await storedCaptains()).toEqual([]);
        expect(captainLogs()).toEqual([]);
      });
    });

    describe("criterion 3, step 4: not one of the four", () => {
      it.each([4, 1])(
        "answers failed to Eva, who replaced Bia after the draw, for turn %i",
        async (number) => {
          const { draft } = await draftWithPicks();
          vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
          const eva = await enter("Eva", { email: "eva@example.com" });
          expect(await chooseCaptain(eva, draft, number)).toStrictEqual(FAILED);
          await expectNone();
          expect(revalidatePath).not.toHaveBeenCalled();
          expect(captainLogs()).toStrictEqual(
            await refused("Eva", "not_a_player"),
          );
        },
      );
    });

    describe("criterion 3, step 5: the draft is not over", () => {
      it("answers failed with 19 picks, for one's own turn", async () => {
        const { friends, draft } = await draftWithPicks(19);
        expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(
          FAILED,
        );
        await expectNone();
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(captainLogs()).toStrictEqual(await refused("Caio", "not_over"));
      });
    });

    describe("criterion 3, step 6: another friend's turn", () => {
      it.each<[keyof Friends, number]>([
        ["Caio", 2],
        ["Ana", 1],
        ["Bia", 3],
      ])("answers failed to %s asking for turn %i", async (name, turn) => {
        const { friends, draft } = await draftWithPicks();
        expect(await chooseCaptain(friends[name], draft, turn)).toStrictEqual(
          FAILED,
        );
        await expectNone();
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(captainLogs()).toStrictEqual(
          await refused(String(name), "not_own_pick"),
        );
      });

      it("comes before the captain already chosen", async () => {
        const { friends, draft } = await draftWithPicks();
        await setCaptain(1);
        expect(await chooseCaptain(friends.Caio, draft, 2)).toStrictEqual(
          FAILED,
        );
      });

      it("refuses a choice sent after another friend signed in on the same browser", async () => {
        const { friends, draft } = await draftWithPicks();
        // Caio's page is still open; the browser's cookies are now Ana's.
        useBrowser(friends.Ana);
        expect(await captainAction(captainForm(draft, 1))).toStrictEqual(
          FAILED,
        );
        await expectNone();
      });
    });
  },
);
