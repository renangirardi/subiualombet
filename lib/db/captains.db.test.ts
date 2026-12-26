// Criterion 5 of docs/features/captain-choice.md, and "The record": the save,
// what the database itself refuses, the migration and the setup guide.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addPicks,
  setCaptain,
  storedCaptains,
} from "@/testing/captain.harness";
import { addFriends, addSeason, stored } from "@/testing/draft.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { findCaptainSeason, saveCaptain } from "./captains";
import { getDb } from "./getDb";

async function over(year = 2027, names?: string[]) {
  const ids = names ? await addFriends(names) : await idsOfFriends();
  const season = await addSeason(year, ids);
  await addPicks(year);
  return season;
}

async function idsOfFriends() {
  const users = await getDb().user.findMany({ orderBy: { email: "asc" } });
  return users.length ? users.map((user) => user.id) : addFriends();
}

const pickOf = (number: number, year = 2027) =>
  getDb().pick.findFirstOrThrow({ where: { number, season: { year } } });

const playerAt = (position: number, year = 2027) =>
  getDb().seasonPlayer.findFirstOrThrow({
    where: { position, season: { year } },
  });

const set = async (position: number, captainPickId: string) =>
  getDb().seasonPlayer.update({
    where: { id: (await playerAt(position)).id },
    data: { captainPickId },
  });

/** The statements of "Repeat a test draft", in the order of the guide. */
function guideStatements(): string[] {
  const guide = readFileSync("docs/setup-guide.md", "utf8");
  const found =
    /(?:UPDATE season_players|DELETE FROM (?:picks|seasons))\b[^;]*;/g;
  return [...guide.matchAll(found)].map(([statement]) => statement);
}

describe.skipIf(!testDatabaseUrl)("captain-choice: stored captains", () => {
  useTestDatabase();

  const asked = (createdAt: Date, over_ = {}) => ({
    year: 2027,
    createdAt,
    position: 1,
    number: 8,
    ...over_,
  });

  describe("saveCaptain", () => {
    it("saves the pick for that player only, and returns the season's id", async () => {
      const season = await over();
      expect(await saveCaptain(asked(season.createdAt))).toBe(season.id);
      expect(await storedCaptains()).toStrictEqual([{ by: "Ana", number: 8 }]);
    });

    it("changes nothing once the player has a captain", async () => {
      const season = await over();
      await setCaptain(1);
      expect(await saveCaptain(asked(season.createdAt))).toBeNull();
      expect(await storedCaptains()).toStrictEqual([{ by: "Ana", number: 1 }]);
    });

    it.each([
      ["another moment", { createdAt: new Date("2020-01-01") }],
      ["another year", { year: 2028 }],
      ["a place with no player", { position: 5 }],
      ["a turn with no pick", { number: 21 }],
    ])("saves nothing for %s", async (_, change) => {
      const season = await over();
      expect(await saveCaptain(asked(season.createdAt, change))).toBeNull();
      expect(await storedCaptains()).toEqual([]);
    });

    it("throws when the database is given another player's pick", async () => {
      const season = await over();
      await expect(
        saveCaptain(asked(season.createdAt, { number: 2 })),
      ).rejects.toThrow();
      expect(await storedCaptains()).toEqual([]);
    });
  });

  describe("findCaptainSeason", () => {
    it("gives null for a year with no draft", async () => {
      expect(await findCaptainSeason(2030)).toBeNull();
    });

    it("gives the count of picks and each captain's turn, without record ids", async () => {
      const season = await over();
      await setCaptain(8);
      const found = (await findCaptainSeason(2027))!;
      expect(found._count).toStrictEqual({ picks: 20 });
      expect(found.createdAt).toEqual(season.createdAt);
      const captains = found.players.map((each) => [
        each.position,
        each.captainPick?.number ?? null,
      ]);
      expect(captains.sort()).toEqual([
        [1, 8],
        [2, null],
        [3, null],
        [4, null],
      ]);
      expect(JSON.stringify(found)).not.toContain('"id"');
    });
  });

  describe("criterion 5: the database's own refusals", () => {
    it("refuses another friend's pick as captain", async () => {
      await over();
      await expect(set(1, (await pickOf(2)).id)).rejects.toThrow();
      expect(await storedCaptains()).toEqual([]);
    });

    it("refuses a pick of another year, of the same friend in the same place", async () => {
      await over();
      await over(2028);
      await expect(set(1, (await pickOf(1, 2028)).id)).rejects.toThrow();
      expect(await storedCaptains()).toEqual([]);
    });

    it("refuses to delete a pick that is a captain, and keeps the captain", async () => {
      await over();
      await setCaptain(1);
      const { id } = await pickOf(1);
      await expect(getDb().pick.delete({ where: { id } })).rejects.toThrow();
      expect(await storedCaptains()).toStrictEqual([{ by: "Ana", number: 1 }]);
      expect(await getDb().pick.count()).toBe(20);
    });

    it("lets the name of a captain's pick be corrected", async () => {
      await over();
      await setCaptain(1);
      const { id } = await pickOf(1);
      await getDb().pick.update({ where: { id }, data: { name: "Pele" } });
      expect(await storedCaptains()).toStrictEqual([{ by: "Ana", number: 1 }]);
    });
  });

  describe("criterion 5: the migration", () => {
    const SCHEMA = "captain_migration";

    const statements = (folder: string) =>
      readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8")
        .replace(/--.*$/gm, "")
        .split(";")
        .filter((statement) => statement.trim() !== "");

    it("leaves the players already stored with no captain", async () => {
      const before = [
        "20261224140842_add_users",
        "20261224225224_add_seasons",
        "20261225130000_add_picks",
      ];
      const rows = await getDb().$transaction(async (tx) => {
        const run = (sql: string) => tx.$executeRawUnsafe(sql);
        await run(`CREATE SCHEMA ${SCHEMA}`);
        await run(`SET LOCAL search_path TO ${SCHEMA}`);
        for (const sql of before.flatMap(statements)) await run(sql);
        const id = "gen_random_uuid()";
        await run(`INSERT INTO users (id, email, name, signed_in_at)
          VALUES (${id}, 'ana@example.com', 'Ana', now())`);
        await run(`INSERT INTO seasons (id, year, started_by_user_id)
          SELECT ${id}, 2027, id FROM users`);
        await run(`INSERT INTO season_players (id, season_id, user_id, position)
          SELECT ${id}, s.id, s.started_by_user_id, 1 FROM seasons s`);
        for (const sql of statements("20261225140000_add_captains")) {
          await run(sql);
        }
        const found = await tx.$queryRawUnsafe(
          "SELECT position, captain_pick_id FROM season_players",
        );
        await run(`DROP SCHEMA ${SCHEMA} CASCADE`);
        return found;
      });
      expect(rows).toStrictEqual([{ position: 1, captain_pick_id: null }]);
    });
  });

  describe("criterion 5: the setup guide's three statements", () => {
    it("empty the captains, then delete the picks, then the season", () => {
      expect(
        guideStatements().map((each) => each.split(/\s+/).slice(0, 3)),
      ).toEqual([
        ["UPDATE", "season_players", "SET"],
        ["DELETE", "FROM", "picks"],
        ["DELETE", "FROM", "seasons"],
      ]);
    });

    async function run(email: string) {
      await over();
      // Another year, which the statements do not name.
      await over(2028);
      await setCaptain(1);
      await setCaptain(2);
      await setCaptain(1, 2028);
      // The first player of each season started it.
      const starter = (await playerAt(1)).userId;
      await getDb().user.update({ where: { id: starter }, data: { email } });
      for (const statement of guideStatements()) {
        await getDb().$executeRawUnsafe(statement);
      }
    }

    it("delete a made-up friend's draft with captains, and no other year's", async () => {
      await run("made-up@example.com");
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await storedCaptains()).toEqual([]);
      expect(await storedCaptains(2028)).toHaveLength(1);
    });

    it("spare a draft that a real address started, with its captains", async () => {
      await run("someone@gmail.com");
      expect(await stored()).toEqual({ seasons: 2, players: 8 });
      expect(await storedCaptains()).toHaveLength(2);
      expect(await storedCaptains(2028)).toHaveLength(1);
      expect(await getDb().pick.count()).toBe(40);
    });
  });
});
