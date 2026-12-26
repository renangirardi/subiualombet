// Criteria 3 and 4 of docs/features/unlisted-death.md, as the server holds them:
// names, dates and the undo. The real sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftWithPicks, openCaptains } from "@/testing/captain.harness";
import { addDeath, NOON, TODAY } from "@/testing/death.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { correct, records } from "@/testing/pickCorrection.harness";
import { readScoreboard } from "@/testing/scoreboard.harness";
import {
  addUnlisted,
  readUnlisted,
  recordUnlisted,
  removeUnlisted,
  storedUnlisted,
  unlistedLogs,
} from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const FAILED = { problem: "failed" };
const ON_LIST = { problem: "on_list" };

describe.skipIf(!testDatabaseUrl)("unlisted-death: names and undo", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(revalidatePath).mockClear();
  });

  const idOf = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  describe("criterion 3: names", () => {
    it.each([
      ["without", false],
      ["with", true],
    ])(
      "answers on_list to ÉLIS and stores nothing, %s Elis's death recorded",
      async (_, dead) => {
        const { friends, draft } = await draftWithPicks();
        if (dead) await addDeath(2);
        logged.length = 0;
        vi.mocked(console.info).mockClear();
        expect(await recordUnlisted(friends.Caio, draft, "ÉLIS")).toStrictEqual(
          ON_LIST,
        );
        expect(await storedUnlisted()).toEqual([]);
        expect(unlistedLogs()).toEqual([]);
      },
    );

    it.each([
      ["the same date", TODAY, null],
      ["another date", "2027-07-27", "already_recorded"],
    ])(
      "answers JO SOARES after Jô Soares on %s, leaving the row as it was",
      async (_, date, problem) => {
        const { friends, draft } = await draftWithPicks();
        await recordUnlisted(friends.Ana, draft, "Jô Soares");
        const before = await getDb().unlistedDeath.findMany();
        expect(
          await recordUnlisted(friends.Bia, draft, "JO SOARES", date),
        ).toStrictEqual({ problem });
        expect(await getDb().unlistedDeath.findMany()).toStrictEqual(before);
      },
    );

    it("keeps both after Ana's pick is corrected to Tim Maia, with the same points, and undoes this one", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia");
      await addDeath(1);
      const points = async () =>
        readScoreboard(await openCaptains(friends.Ana))!.friends;
      const before = await points();

      expect(
        await correct(friends.Ana, draft, 2, "Elis", "Tim Maia"),
      ).toStrictEqual(DONE);

      const html = await openCaptains(friends.Ana);
      expect(readUnlisted(html)).toEqual(["Tim Maia"]);
      expect(html.slice(0, html.indexOf("Fora das listas"))).toContain(
        ">Tim Maia</span>",
      );
      expect(await points()).toStrictEqual(before);
      expect((await storedUnlisted())[0].name).toBe("Tim Maia");
      // To record it again is now refused, and the old record can be undone.
      expect(
        await recordUnlisted(friends.Ana, draft, "Tim Maia"),
      ).toStrictEqual(ON_LIST);
      expect(
        await removeUnlisted(friends.Ana, draft, "Tim Maia"),
      ).toStrictEqual(DONE);
      expect(await storedUnlisted()).toEqual([]);
    });

    it("saves a name of 80 characters", async () => {
      const { friends, draft } = await draftWithPicks();
      const name = "a".repeat(80);
      expect(await recordUnlisted(friends.Ana, draft, name)).toStrictEqual(
        DONE,
      );
      expect((await storedUnlisted())[0].name).toBe(name);
    });

    it.each([
      ["81 characters", "a".repeat(81)],
      ["no letter or number", "..."],
      ["an empty name", ""],
      ["only spaces", "   "],
    ])("answers failed to %s sent by hand", async (_, name) => {
      const { friends, draft } = await draftWithPicks();
      expect(await recordUnlisted(friends.Ana, draft, name)).toStrictEqual(
        FAILED,
      );
      expect(await storedUnlisted()).toEqual([]);
    });

    it("does not take a nickname for the listed person", async () => {
      const { friends, draft } = await draftWithPicks();
      expect(await recordUnlisted(friends.Ana, draft, "Edson")).toStrictEqual(
        DONE,
      );
    });
  });

  describe("criterion 3: dates", () => {
    it.each(["2027-01-01", TODAY])("saves %s", async (date) => {
      const { friends, draft } = await draftWithPicks();
      expect(
        await recordUnlisted(friends.Caio, draft, "Tim Maia", date),
      ).toStrictEqual(DONE);
      expect((await storedUnlisted())[0].date).toBe(date);
    });

    it.each(["2027-07-29", "2026-12-31", "2028-01-01"])(
      "answers failed to %s sent by hand",
      async (date) => {
        const { friends, draft } = await draftWithPicks();
        expect(
          await recordUnlisted(friends.Caio, draft, "Tim Maia", date),
        ).toStrictEqual(FAILED);
        expect(await storedUnlisted()).toEqual([]);
        expect(unlistedLogs()).toStrictEqual([
          {
            level: "warn",
            event: "unlisted_death_refused",
            userId: await idOf("Caio"),
            action: "record",
            reason: "bad_date",
          },
        ]);
      },
    );

    it("refuses the 29th at 23:30 on the 28th in São Paulo, already the 29th in UTC", async () => {
      vi.setSystemTime(new Date("2027-07-29T02:30:00Z"));
      const { friends, draft } = await draftWithPicks();
      expect(
        await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-07-29"),
      ).toStrictEqual(FAILED);
      expect(
        await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-07-28"),
      ).toStrictEqual(DONE);
    });

    it("saves 31 December 2027 in 2028", async () => {
      vi.setSystemTime(new Date("2028-02-01T12:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      expect(
        await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-12-31"),
      ).toStrictEqual(DONE);
    });
  });

  describe("criterion 4: undo", () => {
    it("lets Bia delete Ana's record and no other, and the name be recorded again", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia");
      await recordUnlisted(friends.Ana, draft, "Jô Soares");
      const picks = await records();
      logged.length = 0;
      vi.mocked(console.info).mockClear();
      vi.mocked(revalidatePath).mockClear();

      expect(
        await removeUnlisted(friends.Bia, draft, "Tim Maia"),
      ).toStrictEqual(DONE);

      expect((await storedUnlisted()).map((each) => each.name)).toEqual([
        "Jô Soares",
      ]);
      expect(await records()).toStrictEqual(picks);
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      const season = await getDb().season.findUniqueOrThrow({
        where: { year: 2027 },
      });
      expect(unlistedLogs()).toStrictEqual([
        {
          level: "info",
          event: "unlisted_death_removed",
          userId: await idOf("Bia"),
          seasonId: season.id,
          year: 2027,
          date: TODAY,
        },
      ]);
      expect(logged.join()).not.toContain("Tim");
      expect(readUnlisted(await openCaptains(friends.Bia))).toEqual([
        "Jô Soares",
      ]);
      expect(
        await recordUnlisted(friends.Bia, draft, "Tim Maia", "2027-07-27"),
      ).toStrictEqual(DONE);
    });

    it("never erases the record of another year", async () => {
      const { friends, draft } = await draftWithPicks();
      await getDb().season.create({
        data: { year: 2028, startedByUserId: await idOf("Ana") },
      });
      await addUnlisted("Tim Maia");
      await addUnlisted("Tim Maia", TODAY, "Ana", 2028);
      expect(
        await removeUnlisted(friends.Bia, draft, "Tim Maia"),
      ).toStrictEqual(DONE);
      expect(await storedUnlisted()).toEqual([]);
      expect(await storedUnlisted(2028)).toHaveLength(1);
    });
  });
});
