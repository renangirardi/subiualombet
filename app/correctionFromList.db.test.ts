// Criteria 2, 3, 4 and 6 of docs/features/correction-from-list.md, "The server".
// A correction here is sent to the action as it is, with no name registered on
// the way. The real sign-in, action and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { correctAction } from "@/app/draftActions";
import { getDb } from "@/lib/db/getDb";
import { findName, insertNames } from "@/lib/db/names";
import type { DraftId } from "@/lib/draft/draftState";
import { namesToSave } from "@/lib/names/nameSaving";
import { pick } from "@/testing/draftPick.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { storedRows, withoutTable } from "@/testing/names.harness";
import {
  correctionForm,
  correctionLogs,
  draftWith,
  idOf,
  records,
} from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/names", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/db/names")>();
  return { ...real, findName: vi.fn(real.findName) };
});

const SAVED = { problem: null };
const UNREGISTERED = { problem: "not_registered" };

const registered = (...names: string[]) => insertNames(namesToSave(names));
const forget = (name: string) =>
  getDb().famousName.deleteMany({ where: { name } });
const names = async () => (await records()).map((row) => row.name);

/** A correction as it is sent, registering nothing. */
function send(
  browser: Browser,
  draft: DraftId,
  number: number,
  current: string,
  name: string,
) {
  switchTo(browser);
  return correctAction(correctionForm(draft, number, current, name));
}

describe.skipIf(!testDatabaseUrl)("correction-from-list: the server", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(findName).mockClear();
  });

  describe("criterion 2: another spelling", () => {
    it.each([
      ["Pele", "Pelé"],
      ["O’Neil", "O'Neil"],
    ])(
      "saves %s as %s in the pick, leaving the registered name and its date",
      async (from, to) => {
        const { friends, draft } = await draftWith([from]);
        const before = await storedRows();
        vi.setSystemTime(Date.now() + 60_000);
        expect(await send(friends.Caio, draft, 1, from, to)).toStrictEqual(
          SAVED,
        );
        expect(await names()).toEqual([to]);
        expect(await storedRows()).toStrictEqual(before);
        expect(before.map((row) => row.name)).toEqual([from]);
      },
    );

    it("brings the registered spelling back", async () => {
      const { friends, draft } = await draftWith(["Pele"]);
      await send(friends.Caio, draft, 1, "Pele", "Pelé");
      expect(await send(friends.Caio, draft, 1, "Pelé", "Pele")).toStrictEqual(
        SAVED,
      );
      expect(await names()).toEqual(["Pele"]);
    });
  });

  describe("criterion 3: only registered names", () => {
    it("answers not_registered to an unregistered name, saving and logging nothing", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      const before = await records();
      logged.length = 0;
      vi.mocked(revalidatePath).mockClear();
      expect(await send(friends.Caio, draft, 1, "Pelle", "Gal")).toStrictEqual(
        UNREGISTERED,
      );
      expect(await records()).toStrictEqual(before);
      expect(logged).toEqual([]);
      // The answer arrives with the page as it is now.
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027/draft");
    });

    it("saves the text sent, not the registered spelling", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await registered("Pelé");
      expect(
        await send(friends.Caio, draft, 1, "Pelle", "  PELE "),
      ).toStrictEqual(SAVED);
      expect(await records()).toMatchObject([
        { name: "PELE", normalizedName: "pele" },
      ]);
    });

    it("answers name_taken before looking: an unregistered name of another pick", async () => {
      const { friends, draft } = await draftWith(["Pelle", "Zico"]);
      await forget("Zico");
      vi.mocked(findName).mockClear();
      expect(await send(friends.Caio, draft, 1, "Pelle", "ZICO")).toStrictEqual(
        { problem: "name_taken" },
      );
      expect(findName).not.toHaveBeenCalled();
    });

    it("answers null to a repeat of the saved name, though it is not registered", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await forget("Pelle");
      vi.mocked(findName).mockClear();
      expect(await send(friends.Caio, draft, 1, "Pele", "Pelle")).toStrictEqual(
        SAVED,
      );
      expect(findName).not.toHaveBeenCalled();
    });

    it.each<[string, string, Partial<DraftId>, string, string]>([
      ["a draft that is gone", "Caio", { year: 2030 }, "Pelle", "undone"],
      ["another friend's pick", "Ana", {}, "Pelle", "failed"],
      ["a saved name that changed", "Caio", {}, "Nara", "changed"],
    ])(
      "makes no query for names for %s",
      async (_, friend, other, current, problem) => {
        const { friends, draft } = await draftWith(["Pelle"]);
        vi.mocked(findName).mockClear();
        const asked = { ...draft, ...other };
        expect(
          await send(friends[friend], asked, 1, current, "Gal"),
        ).toStrictEqual({ problem });
        expect(findName).not.toHaveBeenCalled();
      },
    );

    it("answers failed, saving nothing, when the names cannot be read", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await registered("Pelé");
      const before = await records();
      logged.length = 0;
      vi.mocked(revalidatePath).mockClear();
      const answer = await withoutTable("famous_names", () =>
        send(friends.Caio, draft, 1, "Pelle", "Pelé"),
      );
      expect(answer).toStrictEqual({ problem: "failed" });
      expect(await records()).toStrictEqual(before);
      expect(correctionLogs()).toStrictEqual([
        {
          level: "error",
          event: "draft_correction_failed",
          code: expect.any(String),
          userId: await idOf("Caio"),
          year: 2027,
        },
      ]);
      expect(logged.join("\n")).not.toMatch(/Pel|pele|@/);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("corrects an old pick with an unregistered name to a registered one", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await forget("Pelle");
      await registered("Pelé");
      expect(await send(friends.Caio, draft, 1, "Pelle", "Pelé")).toStrictEqual(
        SAVED,
      );
      expect(await names()).toEqual(["Pelé"]);
    });

    it("answers not_registered for a name deleted by hand meanwhile", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await registered("Pelé");
      await forget("Pelé");
      expect(await send(friends.Caio, draft, 1, "Pelle", "Pelé")).toStrictEqual(
        UNREGISTERED,
      );
      expect(await names()).toEqual(["Pelle"]);
    });
  });

  describe("criterion 4: register the right one", () => {
    it("leaves the wrong spelling registered, free to be picked", async () => {
      const { friends, draft } = await draftWith(["Pelle"]);
      await registered("Pelé");
      await send(friends.Caio, draft, 1, "Pelle", "Pelé");
      expect((await storedRows()).map((row) => row.name)).toEqual([
        "Pelé",
        "Pelle",
      ]);
      expect(await pick(friends.Ana, draft, 2, "Pelle")).toStrictEqual(SAVED);
      expect(await names()).toEqual(["Pelé", "Pelle"]);
    });
  });
});
