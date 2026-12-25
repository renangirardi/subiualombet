// The stored records of docs/features/draft-order.md: their ranges, their
// uniqueness, the deletion policy and the one-transaction save.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  addFriends,
  addSeason,
  emailOf,
  stored,
} from "@/testing/draft.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "./getDb";
import {
  createSeason,
  deleteSeason,
  findFriends,
  findSeasons,
} from "./seasons";

const UNKNOWN = "00000000-0000-4000-8000-000000000000";
const NOTHING = { seasons: 0, players: 0 };

/** The statement a developer copies from "Repeat a test draft". */
function guideDelete(): string {
  const guide = readFileSync("docs/setup-guide.md", "utf8");
  const statement = /DELETE FROM seasons\b[^;]*;/.exec(guide);
  return statement![0];
}

describe.skipIf(!testDatabaseUrl)("draft-order: stored seasons", () => {
  useTestDatabase();

  async function four() {
    const playerIds = await addFriends();
    return { year: 2026, startedByUserId: playerIds[2], playerIds };
  }

  it("saves the season, its starter and positions 1 to 4 in the given order", async () => {
    const season = await four();
    season.playerIds.reverse();
    const id = await createSeason(season);
    const saved = await getDb().season.findUniqueOrThrow({
      where: { id: id! },
      include: { players: { orderBy: { position: "asc" } } },
    });
    expect(saved).toMatchObject({
      year: 2026,
      startedByUserId: season.startedByUserId,
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(saved.players.map((p) => [p.position, p.userId])).toEqual(
      season.playerIds.map((userId, index) => [index + 1, userId]),
    );
  });

  it("reads each year's players by position, with no record id", async () => {
    const ids = await addFriends();
    const rows = {
      create: [3, 1, 4, 2].map((p) => ({ position: p, userId: ids[p - 1] })),
    };
    await getDb().season.create({
      data: { year: 2026, startedByUserId: ids[0], players: rows },
    });
    const [season] = await findSeasons([2026, 2027]);
    expect(season.players.map((p) => p.user.name)).toEqual([
      "Ana",
      "Bia",
      "Caio",
      "Duda",
    ]);
    expect(JSON.stringify(season)).not.toContain(ids[0]);
    expect(await findSeasons([2027])).toEqual([]);
    expect(await findSeasons([])).toEqual([]);
  });

  it("finds only the records of the addresses asked for", async () => {
    await addFriends(["Ana", "Eva"]);
    const found = await findFriends([emailOf("Ana"), emailOf("Bia")]);
    expect(found.map((friend) => friend.name)).toEqual(["Ana"]);
    expect(await findFriends([])).toEqual([]);
  });

  it("answers null and changes nothing when the year already has a draft", async () => {
    const season = await four();
    await createSeason(season);
    const before = await findSeasons([2026]);
    const second = { ...season, playerIds: [...season.playerIds].reverse() };
    expect(await createSeason(second)).toBeNull();
    expect(await findSeasons([2026])).toEqual(before);
    expect(await stored()).toEqual({ seasons: 1, players: 4 });
  });

  it("saves one of two simultaneous starts of a year", async () => {
    const season = await four();
    const results = await Promise.all([
      createSeason(season),
      createSeason(season),
    ]);
    expect(results.filter((id) => id === null)).toHaveLength(1);
    expect(await stored()).toEqual({ seasons: 1, players: 4 });
  });

  it("answers null when another draft commits while this one waits on it", async () => {
    const season = await four();
    const { second } = await getDb().$transaction(async (tx) => {
      await tx.season.create({
        data: { year: 2026, startedByUserId: season.startedByUserId },
      });
      const call = createSeason(season);
      await expect
        .poll(async () => {
          const rows = await getDb().$queryRaw<unknown[]>`
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          return rows.length;
        })
        .toBeGreaterThan(0);
      return { second: call };
    });
    expect(await second).toBeNull();
    expect(await stored()).toEqual({ seasons: 1, players: 0 });
  });

  it.each([
    [
      "the last player has no record",
      (ids: string[]) => [...ids.slice(0, 3), UNKNOWN],
    ],
    [
      "one friend takes two places",
      (ids: string[]) => [...ids.slice(0, 3), ids[0]],
    ],
    ["there is a fifth position", (ids: string[]) => [...ids, ids[0]]],
  ])("leaves nothing and throws when %s", async (_, broken) => {
    const season = await four();
    await expect(
      createSeason({ ...season, playerIds: broken(season.playerIds) }),
    ).rejects.toThrow();
    expect(await stored()).toEqual(NOTHING);
  });

  it.each([2000, 2100])("stores the year %i", async (year) => {
    const season = await four();
    expect(await createSeason({ ...season, year })).not.toBeNull();
  });

  it.each([1999, 2101])("refuses in the database the year %i", async (year) => {
    const season = await four();
    await expect(createSeason({ ...season, year })).rejects.toThrow();
    expect(await stored()).toEqual(NOTHING);
  });

  it.each([0, 5])(
    "refuses in the database the position %i",
    async (position) => {
      const [userId] = await addFriends(["Ana"]);
      await expect(
        getDb().season.create({
          data: {
            year: 2026,
            startedByUserId: userId,
            players: { create: [{ userId, position }] },
          },
        }),
      ).rejects.toThrow(/season_players_position_range/);
      expect(await stored()).toEqual(NOTHING);
    },
  );

  it.each([
    ["two players in one position", 1, 1],
    ["one friend twice", 0, 2],
  ])("refuses in the database %s", async (_, friend, position) => {
    const ids = await addFriends(["Ana", "Bia"]);
    const { id: seasonId } = await getDb().season.create({
      data: {
        year: 2026,
        startedByUserId: ids[0],
        players: { create: [{ userId: ids[0], position: 1 }] },
      },
    });
    await expect(
      getDb().seasonPlayer.create({
        data: { seasonId, userId: ids[friend], position },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("deletes a season's four players with it, and no friend", async () => {
    const ids = await addFriends();
    const { id } = await addSeason(2026, ids);
    await addSeason(2027, ids);
    await getDb().season.delete({ where: { id } });
    expect(await stored()).toEqual({ seasons: 1, players: 4 });
    expect(await getDb().user.count()).toBe(4);
  });

  it("refuses to delete the record of a player", async () => {
    const ids = await addFriends();
    await addSeason(2026, ids);
    await expect(
      getDb().user.delete({ where: { id: ids[3] } }),
    ).rejects.toThrow();
    expect(await getDb().user.count()).toBe(4);
  });

  it("refuses to delete the record of a starter who is not a player", async () => {
    const ids = await addFriends([...["Ana", "Bia", "Caio", "Duda"], "Eva"]);
    await getDb().season.create({
      data: { year: 2026, startedByUserId: ids[4] },
    });
    await expect(
      getDb().user.delete({ where: { id: ids[4] } }),
    ).rejects.toThrow();
    expect(await getDb().user.count()).toBe(5);
  });

  it.each([
    ["deletes a made-up friend's season", "ana@example.com", 0],
    ["spares a season a real address started", "ana@gmail.com", 1],
  ])("the setup guide's DELETE %s", async (_, email, left) => {
    const playerIds = await addFriends();
    await getDb().user.update({
      where: { id: playerIds[0] },
      data: { email },
    });
    await addSeason(2027, playerIds);
    await getDb().$executeRawUnsafe(guideDelete());
    expect(await stored()).toEqual({ seasons: left, players: left * 4 });
  });
});

describe.skipIf(!testDatabaseUrl)("draft-undo: deleting a season", () => {
  useTestDatabase();

  const sql = (text: string) => getDb().$executeRawUnsafe(text);
  afterEach(async () => {
    await sql("DROP TRIGGER IF EXISTS blocked ON seasons");
    await sql("DROP TRIGGER IF EXISTS blocked ON season_players");
    await sql("DROP FUNCTION IF EXISTS blocked()");
  });

  const later = (moment: Date) => new Date(moment.getTime() + 1);

  async function twoYears() {
    const ids = await addFriends();
    const first = await addSeason(2026, ids);
    const second = await addSeason(2027, ids);
    return { ids, first, second };
  }

  it("criterion 2: deletes that season and its four players only", async () => {
    const { first, second } = await twoYears();
    expect(await deleteSeason(2026, first.createdAt)).toBe(first.id);
    expect(await stored()).toEqual({ seasons: 1, players: 4 });
    expect((await getDb().season.findMany()).map((s) => s.id)).toEqual([
      second.id,
    ]);
    expect(await getDb().user.count()).toBe(4);
  });

  it.each([
    ["another moment, a millisecond later", 2026],
    ["a year with no draft", 2028],
  ])("answers null and deletes nothing for %s", async (_, year) => {
    const { first } = await twoYears();
    const moment = year === 2026 ? later(first.createdAt) : first.createdAt;
    expect(await deleteSeason(year, moment)).toBeNull();
    expect(await stored()).toEqual({ seasons: 2, players: 8 });
  });

  it("criterion 3: spares the newer draft that commits while this deletion waits on the old one", async () => {
    const ids = await addFriends();
    const old = await addSeason(2026, ids);
    const { deletion, newId } = await getDb().$transaction(async (tx) => {
      await tx.season.delete({ where: { id: old.id } });
      const { id } = await tx.season.create({
        data: {
          year: 2026,
          startedByUserId: ids[1],
          createdAt: later(old.createdAt),
        },
      });
      const call = deleteSeason(2026, old.createdAt);
      await expect
        .poll(async () => {
          const rows = await getDb().$queryRaw<unknown[]>`
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          return rows.length;
        })
        .toBeGreaterThan(0);
      return { deletion: call, newId: id };
    });
    expect(await deletion).toBeNull();
    expect((await getDb().season.findMany()).map((s) => s.id)).toEqual([newId]);
  });

  // A trigger stands in for a later record, such as a pick, that blocks.
  it.each(["seasons", "season_players"])(
    "criterion 5: throws and keeps the whole draft when the database refuses to delete from %s",
    async (table) => {
      const ids = await addFriends();
      const { createdAt } = await addSeason(2026, ids);
      await sql(`CREATE FUNCTION blocked() RETURNS trigger LANGUAGE plpgsql
        AS $$ BEGIN RAISE EXCEPTION 'blocked'; END $$`);
      await sql(`CREATE TRIGGER blocked BEFORE DELETE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION blocked()`);
      await expect(deleteSeason(2026, createdAt)).rejects.toThrow();
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
    },
  );
});
