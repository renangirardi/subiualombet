// docs/features/death-record.md, "The record": the queries, what the database
// itself refuses, the deletion rules, the migration and the setup guide.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addPicks, setCaptain } from "@/testing/captain.harness";
import { addDeath, storedDeaths, TODAY } from "@/testing/death.harness";
import { addFriends, addSeason, stored } from "@/testing/draft.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { deleteDeath, findDeaths, findDeathSeason, saveDeath } from "./deaths";
import { getDb } from "./getDb";

/** A full draft of the year, started by the first of the four. */
async function over(year = 2027) {
  const users = await getDb().user.findMany({ orderBy: { email: "asc" } });
  const ids = users.length ? users.map((user) => user.id) : await addFriends();
  const season = await addSeason(year, ids.slice(0, 4));
  await addPicks(year);
  return { season, userId: ids[0] };
}

const pickOf = (number: number) =>
  getDb().pick.findFirstOrThrow({
    where: { number, season: { year: 2027 } },
  });

describe.skipIf(!testDatabaseUrl)("death-record: stored deaths", () => {
  useTestDatabase();

  describe("saveDeath", () => {
    it("saves the day as typed for that pick, and returns the season's id", async () => {
      const { season, userId } = await over();
      const death = { year: 2027, createdAt: season.createdAt, number: 3 };
      expect(await saveDeath({ ...death, date: "2027-01-01", userId })).toBe(
        season.id,
      );
      expect(await storedDeaths()).toStrictEqual([
        { number: 3, date: "2027-01-01", by: "Ana" },
      ]);
      const rows = await getDb().$queryRawUnsafe(
        "SELECT died_on::text AS day FROM deaths",
      );
      expect(rows).toStrictEqual([{ day: "2027-01-01" }]);
    });

    it.each([
      ["another moment", { createdAt: new Date("2020-01-01") }],
      ["another year", { year: 2028 }],
      ["a turn with no pick", { number: 21 }],
    ])("saves nothing for %s", async (_, change) => {
      const { season, userId } = await over();
      const death = { year: 2027, createdAt: season.createdAt, number: 1 };
      expect(
        await saveDeath({ ...death, date: TODAY, userId, ...change }),
      ).toBeNull();
      expect(await storedDeaths()).toEqual([]);
    });

    it("throws for a second death of one pick, keeping the first", async () => {
      const { season, userId } = await over();
      await addDeath(1);
      const death = { year: 2027, createdAt: season.createdAt, number: 1 };
      await expect(
        saveDeath({ ...death, date: "2027-07-27", userId }),
      ).rejects.toMatchObject({ code: "P2002" });
      expect(await storedDeaths()).toStrictEqual([
        { number: 1, date: TODAY, by: "Ana" },
      ]);
    });
  });

  describe("deleteDeath", () => {
    const target = (createdAt: Date) => ({
      year: 2027,
      createdAt,
      number: 1,
      date: TODAY,
    });

    it("deletes that row and no other", async () => {
      const { season } = await over();
      await addDeath(1);
      await addDeath(2);
      expect(await deleteDeath(target(season.createdAt))).toBe(season.id);
      expect((await storedDeaths()).map((each) => each.number)).toEqual([2]);
    });

    it.each([
      ["another date", { date: "2027-07-27" }],
      ["another turn", { number: 2 }],
      ["another draft", { createdAt: new Date("2020-01-01") }],
      ["a turn with no pick", { number: 21 }],
    ])("deletes nothing for %s", async (_, change) => {
      const { season } = await over();
      await addDeath(1);
      expect(
        await deleteDeath({ ...target(season.createdAt), ...change }),
      ).toBeNull();
      expect(await storedDeaths()).toHaveLength(1);
    });
  });

  describe("findDeaths and findDeathSeason", () => {
    it("give each death's turn and date, of that very draft only", async () => {
      const { season } = await over();
      const other = await over(2028);
      await addDeath(8, "2027-02-03");
      await addDeath(20);
      await addDeath(1, "2028-01-01", "Ana", 2028);
      const found = await findDeaths(2027, season.createdAt);
      expect(found.sort((a, b) => a.number - b.number)).toStrictEqual([
        { number: 8, date: "2027-02-03" },
        { number: 20, date: TODAY },
      ]);
      expect(await findDeaths(2027, new Date("2020-01-01"))).toEqual([]);
      expect(await findDeaths(2028, other.season.createdAt)).toHaveLength(1);
    });

    it("give the draft with that turn's death, without ids or names", async () => {
      const { season } = await over();
      await addDeath(2);
      expect(await findDeathSeason(2027, 2)).toStrictEqual({
        createdAt: season.createdAt,
        picks: [{ death: { diedOn: new Date("2027-07-28T00:00:00Z") } }],
        _count: { picks: 20 },
      });
      expect((await findDeathSeason(2027, 1))!.picks).toStrictEqual([
        { death: null },
      ]);
      expect(await findDeathSeason(2030, 1)).toBeNull();
    });
  });

  describe("criteria 3 and 4: what the database itself holds", () => {
    it.each(["1999-12-31", "2101-01-01"])("refuses %s", async (date) => {
      await over();
      await expect(addDeath(1, date)).rejects.toThrow("deaths_died_on_check");
      expect(await storedDeaths()).toEqual([]);
    });

    it.each(["2000-01-01", "2100-12-31"])("takes %s", async (date) => {
      await over();
      await addDeath(1, date);
      expect(await storedDeaths()).toHaveLength(1);
    });

    it("deletes a pick's death with the pick, and no other death", async () => {
      await over();
      await addDeath(1);
      await addDeath(2);
      const { id } = await pickOf(1);
      await getDb().pick.delete({ where: { id } });
      expect((await storedDeaths()).map((each) => each.number)).toEqual([2]);
      expect(await getDb().death.count()).toBe(1);
    });

    it("refuses to delete a user who recorded a death", async () => {
      await over();
      // Eva is in no draft, so only the death refers to her.
      await addFriends(["Eva"]);
      await addDeath(1, TODAY, "Eva");
      const email = "eva@example.com";
      await expect(
        getDb().user.delete({ where: { email } }),
      ).rejects.toMatchObject({ code: "P2003" });
      await getDb().death.deleteMany();
      await getDb().user.delete({ where: { email } });
    });
  });

  describe("The record: the migration only adds a table", () => {
    it("creates and alters nothing but deaths", () => {
      const statements = readFileSync(
        "prisma/migrations/20261226105558_add_deaths/migration.sql",
        "utf8",
      )
        .replace(/--.*$/gm, "")
        .split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
      expect(statements.length).toBeGreaterThan(0);
      for (const statement of statements) {
        expect(statement).toMatch(
          /^(CREATE TABLE "deaths"|CREATE UNIQUE INDEX "\w+" ON "deaths"|ALTER TABLE "deaths" ADD CONSTRAINT)(?=[\s(])/,
        );
      }
    });
  });

  describe("criterion 4: the setup guide's three statements, with deaths", () => {
    async function run(email: string) {
      const { userId } = await over();
      // Another year, which the statements do not name.
      await over(2028);
      await setCaptain(1);
      await addDeath(1);
      await addDeath(2);
      await addDeath(1, TODAY, "Ana", 2028);
      await getDb().user.update({ where: { id: userId }, data: { email } });
      const guide = readFileSync("docs/setup-guide.md", "utf8");
      const found =
        /(?:UPDATE season_players|DELETE FROM (?:picks|seasons))\b[^;]*;/g;
      const statements = [...guide.matchAll(found)].map(([sql]) => sql);
      expect(statements).toHaveLength(3);
      for (const sql of statements) await getDb().$executeRawUnsafe(sql);
    }

    it("still delete a made-up draft that has deaths, and only its deaths", async () => {
      await run("made-up@example.com");
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await getDb().death.count()).toBe(1);
      expect(await storedDeaths(2028)).toHaveLength(1);
    });

    it("spare a draft that a real address started, with its deaths", async () => {
      await run("someone@gmail.com");
      expect(await stored()).toEqual({ seasons: 2, players: 8 });
      expect(await getDb().death.count()).toBe(3);
    });
  });
});
