// Criteria 3 and 4 of docs/features/death-record.md, as the server holds them: the
// dates and the undo. The real sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftWithPicks, openCaptains } from "@/testing/captain.harness";
import {
  deathLogs,
  NOON,
  recordDeath,
  removeDeath,
  storedDeaths,
  TODAY,
} from "@/testing/death.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { records } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const DONE = { problem: null };
const FAILED = { problem: "failed" };

/** The list item of this name. */
const itemOf = (html: string, name: string) =>
  [...html.matchAll(/<li>(.*?)<\/li>/g)]
    .map(([, item]) => item)
    .find((item) => item.includes(`>${name}</span>`))!;

describe.skipIf(!testDatabaseUrl)("death-record: dates and undo", () => {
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

  describe("criterion 3: dates", () => {
    it.each(["2027-01-01", TODAY])("saves %s", async (date) => {
      const { friends, draft } = await draftWithPicks();
      expect(await recordDeath(friends.Caio, draft, 1, date)).toStrictEqual(
        DONE,
      );
      expect((await storedDeaths())[0].date).toBe(date);
    });

    it.each(["2027-07-29", "2026-12-31", "2028-01-01"])(
      "answers failed to %s sent by hand",
      async (date) => {
        const { friends, draft } = await draftWithPicks();
        expect(await recordDeath(friends.Caio, draft, 1, date)).toStrictEqual(
          FAILED,
        );
        expect(await storedDeaths()).toEqual([]);
        expect(deathLogs()).toStrictEqual([
          {
            level: "warn",
            event: "death_refused",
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
        await recordDeath(friends.Caio, draft, 1, "2027-07-29"),
      ).toStrictEqual(FAILED);
      expect(
        await recordDeath(friends.Caio, draft, 1, "2027-07-28"),
      ).toStrictEqual(DONE);
    });

    it("saves 31 December 2027 in 2028", async () => {
      vi.setSystemTime(new Date("2028-02-01T12:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      expect(
        await recordDeath(friends.Caio, draft, 1, "2027-12-31"),
      ).toStrictEqual(DONE);
    });

    it("saves a date before the draw, if it is in the year", async () => {
      const { friends, draft } = await draftWithPicks();
      const drawn = new Date("2027-01-05T12:00:00.000Z");
      await getDb().season.update({
        where: { year: 2027 },
        data: { createdAt: drawn },
      });
      const after = { ...draft, startedAt: drawn.toISOString() };
      expect(
        await recordDeath(friends.Caio, after, 1, "2027-01-02"),
      ).toStrictEqual(DONE);
    });
  });

  describe("criterion 4: undo", () => {
    it("lets Bia delete Ana's record and no other, and record it again with another date", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Ana, draft, 1);
      await recordDeath(friends.Ana, draft, 2);
      const picks = await records();
      logged.length = 0;
      vi.mocked(console.info).mockClear();
      vi.mocked(revalidatePath).mockClear();

      expect(await removeDeath(friends.Bia, draft, 1)).toStrictEqual(DONE);

      expect(await storedDeaths()).toStrictEqual([
        { number: 2, date: TODAY, by: "Ana" },
      ]);
      expect(await records()).toStrictEqual(picks);
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      const season = await getDb().season.findUniqueOrThrow({
        where: { year: 2027 },
      });
      expect(deathLogs()).toStrictEqual([
        {
          level: "info",
          event: "death_removed",
          userId: await idOf("Bia"),
          seasonId: season.id,
          year: 2027,
          number: 1,
          date: TODAY,
        },
      ]);
      expect(itemOf(await openCaptains(friends.Bia), "Pelé")).not.toContain(
        "Subiu",
      );
      expect(
        await recordDeath(friends.Bia, draft, 1, "2027-07-27"),
      ).toStrictEqual(DONE);
    });
  });
});
