// Criteria 2, 3 and 6 of docs/features/captain-choice.md: what a choice saves,
// that it is final, and what is answered. The real sign-in, check, page, action
// and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findCaptainSeason, saveCaptain } from "@/lib/db/captains";
import { getDb } from "@/lib/db/getDb";
import {
  captainLogs,
  chooseCaptain,
  draftWithPicks,
  openCaptains,
  readCaptains,
  setCaptain,
  storedCaptains,
} from "@/testing/captain.harness";
import { enter } from "@/testing/draftPage.harness";
import { storedPicks } from "@/testing/draftPick.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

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

const SAVED = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };
const CHOSEN = { problem: "already_chosen" };
const PAGE = "/seasons/2027";

describe.skipIf(!testDatabaseUrl)("captain-choice: the choice", () => {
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

  describe("criterion 2: confirming saves the captain", () => {
    it("saves turn 1 as Caio's, changing no pick and no other player", async () => {
      const { friends, draft } = await draftWithPicks();
      const picks = await storedPicks();
      const players = () =>
        getDb().seasonPlayer.findMany({
          where: { position: { not: 1 } },
          orderBy: { position: "asc" },
        });
      const others = await players();
      expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(SAVED);
      expect(await storedCaptains()).toStrictEqual([{ by: "Caio", number: 1 }]);
      expect(await storedPicks()).toStrictEqual(picks);
      expect(await players()).toStrictEqual(others);
      expect(revalidatePath).toHaveBeenCalledWith(PAGE);
    });

    it("shows the captain with no button on every later load, in 2029 too", async () => {
      const { friends, draft } = await draftWithPicks();
      await chooseCaptain(friends.Caio, draft, 1);
      for (const moment of ["2027-06-16", "2029-01-02"]) {
        vi.setSystemTime(new Date(`${moment}T12:00:00Z`));
        const caio = await enter("Caio");
        const shown = readCaptains(await openCaptains(caio));
        expect(shown.own).toContain("Pelé");
        expect(shown.buttons).toEqual([]);
      }
    });

    it("works in 2029 for the draft of 2027", async () => {
      const { draft } = await draftWithPicks();
      vi.setSystemTime(new Date("2029-03-01T12:00:00Z"));
      const caio = await enter("Caio");
      expect(await chooseCaptain(caio, draft, 17)).toStrictEqual(SAVED);
      expect(await storedCaptains()).toStrictEqual([
        { by: "Caio", number: 17 },
      ]);
    });

    it("lets each of the four choose once", async () => {
      const { friends, draft } = await draftWithPicks();
      const turns = { Caio: 1, Ana: 2, Duda: 3, Bia: 4 };
      for (const [name, turn] of Object.entries(turns)) {
        expect(await chooseCaptain(friends[name], draft, turn)).toStrictEqual(
          SAVED,
        );
      }
      expect(await storedCaptains()).toStrictEqual(
        Object.entries(turns).map(([by, number]) => ({ by, number })),
      );
    });

    it("logs the friend's id, the season's id and the year, and never the turn", async () => {
      const { friends, draft } = await draftWithPicks();
      await chooseCaptain(friends.Caio, draft, 17);
      const [season] = await getDb().season.findMany();
      expect(captainLogs()).toStrictEqual([
        {
          level: "info",
          event: "captain_saved",
          userId: await userId("Caio"),
          seasonId: season.id,
          year: 2027,
        },
      ]);
      expect(logged.join()).not.toContain("Ney");
      expect(logged.join()).not.toContain("Fernanda");
      expect(logged.join()).not.toContain("Caio");
    });
  });

  describe("criterion 3, steps 7 and 8: a captain is final", () => {
    it.each([
      ["the same pick", 1, SAVED],
      ["another of his picks", 8, CHOSEN],
    ])(
      "answers Caio asking for %s, saving nothing",
      async (_, turn, answer) => {
        const { friends, draft } = await draftWithPicks();
        await setCaptain(1);
        expect(await chooseCaptain(friends.Caio, draft, turn)).toStrictEqual(
          answer,
        );
        expect(await storedCaptains()).toStrictEqual([
          { by: "Caio", number: 1 },
        ]);
        expect(saveCaptain).not.toHaveBeenCalled();
        expect(revalidatePath).toHaveBeenCalledWith(PAGE);
        expect(captainLogs()).toEqual([]);
      },
    );

    it("keeps the captain through a correction of its name", async () => {
      const { friends, draft } = await draftWithPicks();
      await chooseCaptain(friends.Caio, draft, 1);
      await getDb().pick.updateMany({
        where: { number: 1 },
        data: { name: "Pelé Arantes", normalizedName: "pele arantes" },
      });
      expect(await storedCaptains()).toStrictEqual([{ by: "Caio", number: 1 }]);
      const shown = readCaptains(await openCaptains(friends.Caio));
      expect(shown.own).toContain("Pelé Arantes");
    });
  });

  describe("criterion 3, step 9: the database does not save", () => {
    const failure = async () => [
      {
        level: "error",
        event: "captain_failed",
        code: "P0001",
        userId: await userId("Caio"),
        year: 2027,
      },
    ];

    it("answers failed, with the save's own error, when it refuses", async () => {
      const { friends, draft } = await draftWithPicks();
      const sql = (text: string) => getDb().$executeRawUnsafe(text);
      await sql(`CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'ana@example.com: Pele'; END $$`);
      await sql(`CREATE TRIGGER refuse BEFORE UPDATE ON season_players
        FOR EACH ROW EXECUTE FUNCTION refuse()`);
      try {
        expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(
          FAILED,
        );
      } finally {
        await sql("DROP TRIGGER refuse ON season_players");
        await sql("DROP FUNCTION refuse()");
      }
      expect(await storedCaptains()).toEqual([]);
      // No revalidation: the page could not show the message.
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(captainLogs()).toMatchObject([
        { level: "error", event: "captain_failed", year: 2027 },
      ]);
      expect(logged.join()).not.toContain("Pele");
    });

    it("logs only the code of the error", async () => {
      const { friends, draft } = await draftWithPicks();
      vi.mocked(saveCaptain).mockRejectedValueOnce(
        Object.assign(new Error("ana@example.com"), { code: "P0001" }),
      );
      await chooseCaptain(friends.Caio, draft, 1);
      expect(captainLogs()).toStrictEqual(await failure());
    });
  });

  describe("criterion 6: every answer holds only `problem`", () => {
    it("says nothing else, for any answer", async () => {
      const { friends, draft } = await draftWithPicks();
      const { Caio, Ana } = friends;
      const answers: unknown[] = [
        await chooseCaptain(Caio, draft, 2),
        await chooseCaptain(Caio, draft, 1),
        await chooseCaptain(Caio, draft, 1),
        await chooseCaptain(Caio, draft, 8),
        await chooseCaptain(Ana, { ...draft, year: 2030 }, 2),
        await chooseCaptain(new Map(), draft, 2),
      ];
      expect(answers).toStrictEqual([
        FAILED,
        SAVED,
        SAVED,
        CHOSEN,
        UNDONE,
        SAVED,
      ]);
    });
  });
});
