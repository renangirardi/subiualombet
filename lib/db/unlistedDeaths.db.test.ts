// docs/features/unlisted-death.md, "The record": the queries, what the database
// itself refuses, the deletion rules, the migration and the setup guide.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addPicks, setCaptain } from "@/testing/captain.harness";
import { TODAY } from "@/testing/death.harness";
import { addFriends, addSeason, stored } from "@/testing/draft.harness";
import { addUnlisted, storedUnlisted } from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "./getDb";
import {
  deleteUnlistedDeath,
  findUnlistedDeaths,
  findUnlistedSeason,
  saveUnlistedDeath,
} from "./unlistedDeaths";

/** A full draft of the year, started by the first of the four. */
async function over(year = 2027) {
  const users = await getDb().user.findMany({ orderBy: { email: "asc" } });
  const ids = users.length ? users.map((user) => user.id) : await addFriends();
  const season = await addSeason(year, ids.slice(0, 4));
  await addPicks(year);
  return { season, userId: ids[0] };
}

const names = async (year = 2027) =>
  (await storedUnlisted(year)).map((each) => each.name);

describe.skipIf(!testDatabaseUrl)("unlisted-death: stored records", () => {
  useTestDatabase();

  const record = (createdAt: Date, userId: string) => ({
    year: 2027,
    createdAt,
    name: "Tim Maia",
    normalizedName: "tim maia",
    date: "2027-01-01",
    userId,
  });

  describe("saveUnlistedDeath", () => {
    it("saves the name, the day as typed, the season and who, and returns the season's id", async () => {
      const { season, userId } = await over();
      expect(await saveUnlistedDeath(record(season.createdAt, userId))).toBe(
        season.id,
      );
      const rows = await getDb().$queryRawUnsafe(
        `SELECT season_id, name, normalized_name, died_on::text AS day,
           recorded_by_user_id FROM unlisted_deaths`,
      );
      expect(rows).toStrictEqual([
        {
          season_id: season.id,
          name: "Tim Maia",
          normalized_name: "tim maia",
          day: "2027-01-01",
          recorded_by_user_id: userId,
        },
      ]);
    });

    it.each([
      ["another moment", { createdAt: new Date("2020-01-01") }],
      ["another year", { year: 2028 }],
    ])("saves nothing for %s", async (_, change) => {
      const { season, userId } = await over();
      const death = { ...record(season.createdAt, userId), ...change };
      expect(await saveUnlistedDeath(death)).toBeNull();
      expect(await getDb().unlistedDeath.count()).toBe(0);
    });

    it("throws for a second equal name in the season, keeping the first spelling", async () => {
      const { season, userId } = await over();
      await addUnlisted("Jô Soares");
      const death = {
        ...record(season.createdAt, userId),
        name: "JO SOARES",
        normalizedName: "jo soares",
      };
      await expect(saveUnlistedDeath(death)).rejects.toMatchObject({
        code: "P2002",
      });
      expect(await names()).toEqual(["Jô Soares"]);
    });

    it("takes the same name in another year's draft", async () => {
      await over();
      await over(2028);
      await addUnlisted("Tim Maia");
      await addUnlisted("Tim Maia", "2028-01-10", "Ana", 2028);
      expect(await getDb().unlistedDeath.count()).toBe(2);
    });
  });

  describe("deleteUnlistedDeath", () => {
    const target = (createdAt: Date) => ({
      year: 2027,
      createdAt,
      normalizedName: "tim maia",
      date: TODAY,
    });

    it("deletes that row only: not another name, nor the same name and date of another year", async () => {
      const { season } = await over();
      await over(2028);
      await addUnlisted("Tim Maia");
      await addUnlisted("Jô Soares");
      await addUnlisted("Tim Maia", TODAY, "Ana", 2028);
      expect(await deleteUnlistedDeath(target(season.createdAt))).toBe(
        season.id,
      );
      expect(await names()).toEqual(["Jô Soares"]);
      expect(await names(2028)).toEqual(["Tim Maia"]);
    });

    it.each([
      ["another date", { date: "2027-07-27" }],
      ["another name", { normalizedName: "jo soares" }],
      ["another draft", { createdAt: new Date("2020-01-01") }],
      ["a year with no draft", { year: 2029 }],
    ])("deletes nothing for %s", async (_, change) => {
      const { season } = await over();
      await addUnlisted("Tim Maia");
      expect(
        await deleteUnlistedDeath({ ...target(season.createdAt), ...change }),
      ).toBeNull();
      expect(await names()).toEqual(["Tim Maia"]);
    });
  });

  describe("findUnlistedDeaths", () => {
    const at = (second: number) =>
      new Date(Date.UTC(2027, 6, 28, 0, 0, second));

    it("gives the latest date first and, on one date, the first recorded first", async () => {
      const { season } = await over();
      // Fed in an order unlike the one expected, by name too.
      await addUnlisted("Jô Soares", "2027-03-01", "Ana", 2027, at(1));
      await addUnlisted("Zeca", "2027-07-28", "Ana", 2027, at(3));
      await addUnlisted("Ary", "2027-07-28", "Ana", 2027, at(4));
      await addUnlisted("Tim Maia", "2027-07-28", "Ana", 2027, at(2));
      expect(await findUnlistedDeaths(2027, season.createdAt)).toStrictEqual([
        { name: "Tim Maia", date: "2027-07-28" },
        { name: "Zeca", date: "2027-07-28" },
        { name: "Ary", date: "2027-07-28" },
        { name: "Jô Soares", date: "2027-03-01" },
      ]);
    });

    it("gives only the records of that very draft", async () => {
      const { season } = await over();
      await over(2028);
      await addUnlisted("Tim Maia", "2028-01-01", "Ana", 2028);
      expect(await findUnlistedDeaths(2027, season.createdAt)).toEqual([]);
      expect(await findUnlistedDeaths(2028, new Date("2020-01-01"))).toEqual(
        [],
      );
    });
  });

  describe("findUnlistedSeason", () => {
    it("gives the picks' names and the record of the name asked, without ids", async () => {
      const { season } = await over();
      await addUnlisted("Tim Maia");
      await addUnlisted("Jô Soares", "2027-03-01");
      const found = await findUnlistedSeason(2027, "tim maia");
      expect(Object.keys(found!).sort()).toEqual([
        "createdAt",
        "picks",
        "unlistedDeaths",
      ]);
      expect(found!.createdAt).toStrictEqual(season.createdAt);
      expect(found!.picks).toHaveLength(20);
      expect(found!.unlistedDeaths).toStrictEqual([
        { diedOn: new Date("2027-07-28T00:00:00Z") },
      ]);
    });

    it("gives null for a year with no draft", async () => {
      expect(await findUnlistedSeason(2030, "tim maia")).toBeNull();
    });
  });

  describe("what the database itself holds", () => {
    it.each(["1999-12-31", "2101-01-01"])("refuses %s", async (date) => {
      await over();
      await expect(addUnlisted("Tim Maia", date)).rejects.toThrow(
        "unlisted_deaths_died_on_check",
      );
    });

    it.each(["2000-01-01", "2100-12-31"])("takes %s", async (date) => {
      await over();
      await addUnlisted("Tim Maia", date);
      expect(await getDb().unlistedDeath.count()).toBe(1);
    });

    it.each([0, 81])("refuses a name of %i characters", async (length) => {
      await over();
      await expect(addUnlisted("a".repeat(length))).rejects.toThrow(
        "unlisted_deaths_name_length",
      );
    });

    it.each([1, 80])("takes a name of %i characters", async (length) => {
      await over();
      await addUnlisted("é".repeat(length));
      expect(await getDb().unlistedDeath.count()).toBe(1);
    });

    it("refuses to delete a user who recorded one", async () => {
      await over();
      // Eva is in no draft, so only the record refers to her.
      await addFriends(["Eva"]);
      await addUnlisted("Tim Maia", TODAY, "Eva");
      const email = "eva@example.com";
      await expect(
        getDb().user.delete({ where: { email } }),
      ).rejects.toMatchObject({ code: "P2003" });
      await getDb().unlistedDeath.deleteMany();
      await getDb().user.delete({ where: { email } });
    });
  });

  describe("The record: the migration only adds a table", () => {
    it("creates and alters nothing but unlisted_deaths", () => {
      const folder = readdirSync("prisma/migrations").find((each) =>
        each.endsWith("unlisted_deaths"),
      );
      const statements = readFileSync(
        `prisma/migrations/${folder}/migration.sql`,
        "utf8",
      )
        .replace(/--.*$/gm, "")
        .split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
      expect(statements.length).toBeGreaterThan(0);
      for (const statement of statements) {
        expect(statement).toMatch(
          /^(CREATE TABLE "unlisted_deaths"|CREATE UNIQUE INDEX "\w+" ON "unlisted_deaths"|ALTER TABLE "unlisted_deaths" ADD CONSTRAINT)(?=[\s(])/,
        );
      }
    });
  });

  describe("criterion 4: the setup guide's three statements", () => {
    async function run(email: string) {
      const { userId } = await over();
      // Another year, which the statements do not name.
      await over(2028);
      await setCaptain(1);
      await addUnlisted("Tim Maia");
      await addUnlisted("Jô Soares");
      await addUnlisted("Tim Maia", TODAY, "Ana", 2028);
      await getDb().user.update({ where: { id: userId }, data: { email } });
      const guide = readFileSync("docs/setup-guide.md", "utf8");
      const found =
        /(?:UPDATE season_players|DELETE FROM (?:picks|seasons))\b[^;]*;/g;
      const statements = [...guide.matchAll(found)].map(([sql]) => sql);
      expect(statements).toHaveLength(3);
      for (const sql of statements) await getDb().$executeRawUnsafe(sql);
    }

    it("delete a made-up draft and its records here, sparing another year's", async () => {
      await run("made-up@example.com");
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await getDb().unlistedDeath.count()).toBe(1);
      expect(await names(2028)).toEqual(["Tim Maia"]);
    });

    it("spare a draft that a real address started, with its records", async () => {
      await run("someone@gmail.com");
      expect(await getDb().unlistedDeath.count()).toBe(3);
    });
  });
});
