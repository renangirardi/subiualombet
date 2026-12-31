// Criterion 1 of docs/features/extra-round.md: the draft of 2027 is complete in
// production, and the migration of the extra rounds must leave every record of
// it as it was. Each test builds the database of before in a schema of its own.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Prisma } from "@/lib/db/generated/client";
import { getDb } from "@/lib/db/getDb";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

const MIGRATION = "20261231220000_add_extra_rounds";
const SCHEMA = "extra_round_migration";

const statements = (folder: string) =>
  readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8")
    .replace(/--.*$/gm, "")
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement !== "");

/** Every migration that production had already run. */
const earlier = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((each) => each.isDirectory() && each.name < MIGRATION)
  .map((each) => each.name)
  .sort();

type Tx = Prisma.TransactionClient;
type Row = Record<string, unknown>;

const user = (place: number) => `00000000-0000-4000-8000-00000000000${place}`;

/** A moment of its own for each record, far from the day the test runs. */
const at = (minute: number) =>
  `'2027-01-05T12:${String(minute).padStart(2, "0")}:00.123Z'`;

/** The turns of each place in the snake order. */
const OWNER = [1, 2, 3, 4, 4, 3, 2, 1, 1, 2, 3, 4, 4, 3, 2, 1, 1, 2, 3, 4];

/** The season, its order, 20 picks, captains and both kinds of death. */
async function insertCompleteDraft(tx: Tx, year: number) {
  const run = (sql: string) => tx.$executeRawUnsafe(sql);
  const stamp = (minute: number) => `${at(minute)}, ${at(minute + 1)}`;
  await run(`INSERT INTO seasons
    (id, year, started_by_user_id, created_at, updated_at)
    VALUES (gen_random_uuid(), ${year}, '${user(1)}', ${stamp(1)})`);
  const season = `(SELECT id FROM seasons WHERE year = ${year})`;
  for (const place of [1, 2, 3, 4]) {
    await run(`INSERT INTO season_players
      (id, season_id, user_id, position, created_at, updated_at)
      VALUES (gen_random_uuid(), ${season}, '${user(place)}', ${place},
        ${stamp(2 + place)})`);
  }
  const player = (place: number) => `(SELECT id FROM season_players
    WHERE season_id = ${season} AND position = ${place})`;
  for (const [index, place] of OWNER.entries()) {
    await run(`INSERT INTO picks (id, season_id, season_player_id, number,
        name, normalized_name, created_at, updated_at)
      VALUES (gen_random_uuid(), ${season}, ${player(place)}, ${index + 1},
        'Pessoa ${index + 1}', 'pessoa ${index + 1}', ${stamp(10 + index)})`);
  }
  const pick = (number: number) => `(SELECT id FROM picks
    WHERE season_id = ${season} AND number = ${number})`;
  for (const [place, turn] of [
    [1, 8],
    [2, 2],
    [3, 3],
    [4, 4],
  ]) {
    await run(`UPDATE season_players
      SET captain_pick_id = ${pick(turn)}, updated_at = ${at(40 + place)}
      WHERE id = ${player(place)}`);
  }
  for (const turn of [1, 4, 20]) {
    await run(`INSERT INTO deaths (id, pick_id, died_on, recorded_by_user_id,
        created_at, updated_at)
      VALUES (gen_random_uuid(), ${pick(turn)}, '${year}-03-0${turn % 9}',
        '${user(2)}', ${stamp(45)})`);
  }
  for (const name of ["tim maia", "cazuza"]) {
    await run(`INSERT INTO unlisted_deaths (id, season_id, name,
        normalized_name, died_on, recorded_by_user_id, created_at, updated_at)
      VALUES (gen_random_uuid(), ${season}, '${name}', '${name}',
        '${year}-05-01', '${user(3)}', ${stamp(47)})`);
  }
}

async function insertEverything(tx: Tx) {
  for (const [index, name] of ["ana", "bia", "caio", "duda"].entries()) {
    await tx.$executeRawUnsafe(`INSERT INTO users (id, email, name, image_url,
        signed_in_at, created_at, updated_at)
      VALUES ('${user(index + 1)}', '${name}@example.com', '${name}', NULL,
        ${at(0)}, ${at(1)}, ${at(2)})`);
  }
  await tx.$executeRawUnsafe(`INSERT INTO famous_names
    (id, name, normalized_name, created_at, updated_at)
    VALUES (gen_random_uuid(), 'Gal', 'gal', ${at(3)}, ${at(4)})`);
  await insertCompleteDraft(tx, 2027);
  await insertCompleteDraft(tx, 2028);
}

/** Every row of every table of the schema, whole, in a stable order. */
async function everything(tx: Tx): Promise<Record<string, Row[]>> {
  const tables = await tx.$queryRawUnsafe<{ name: string }[]>(
    `SELECT table_name::text AS name FROM information_schema.tables
      WHERE table_schema = '${SCHEMA}' ORDER BY 1`,
  );
  const found: Record<string, Row[]> = {};
  for (const { name } of tables) {
    found[name] = await tx.$queryRawUnsafe<Row[]>(
      `SELECT * FROM "${name}" ORDER BY id`,
    );
  }
  return found;
}

/** Runs `work` on a database that has every earlier migration and nothing else. */
function onEarlierDatabase<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`CREATE SCHEMA ${SCHEMA}`);
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO ${SCHEMA}`);
      for (const sql of earlier.flatMap(statements)) {
        await tx.$executeRawUnsafe(sql);
      }
      const result = await work(tx);
      await tx.$executeRawUnsafe(`DROP SCHEMA ${SCHEMA} CASCADE`);
      return result;
    },
    { timeout: 30_000 },
  );
}

async function migrate(tx: Tx) {
  for (const sql of statements(MIGRATION)) await tx.$executeRawUnsafe(sql);
}

describe.skipIf(!testDatabaseUrl)(
  "extra-round criterion 1: nothing recorded changes",
  () => {
    useTestDatabase();

    it("keeps every row of every table, updated_at included, with no extra_round_id", async () => {
      const { before, after } = await onEarlierDatabase(async (tx) => {
        await insertEverything(tx);
        const before = await everything(tx);
        await migrate(tx);
        return { before, after: await everything(tx) };
      });
      // The data is there to be lost.
      expect(
        Object.fromEntries(
          Object.entries(before).map(([table, rows]) => [table, rows.length]),
        ),
      ).toStrictEqual({
        deaths: 6,
        famous_names: 1,
        picks: 40,
        season_players: 8,
        seasons: 2,
        unlisted_deaths: 4,
        users: 4,
      });
      const { extra_rounds, picks, ...others } = after;
      expect(extra_rounds).toStrictEqual([]);
      const { picks: picksBefore, ...othersBefore } = before;
      expect(others).toStrictEqual(othersBefore);
      expect(picks).toStrictEqual(
        picksBefore.map((row) => ({ ...row, extra_round_id: null })),
      );
    });

    it("then accepts a pick written as the previous version writes it", async () => {
      const found = await onEarlierDatabase(async (tx) => {
        await insertEverything(tx);
        await tx.$executeRawUnsafe(`INSERT INTO seasons
          (id, year, started_by_user_id)
          VALUES (gen_random_uuid(), 2029, '${user(1)}')`);
        await tx.$executeRawUnsafe(`INSERT INTO season_players
          (id, season_id, user_id, position)
          SELECT gen_random_uuid(), id, '${user(1)}', 1 FROM seasons
          WHERE year = 2029`);
        await migrate(tx);
        await tx.$executeRawUnsafe(`INSERT INTO picks
          (id, season_id, season_player_id, number, name, normalized_name)
          SELECT gen_random_uuid(), p.season_id, p.id, 1, 'Gal', 'gal'
          FROM season_players p JOIN seasons s ON s.id = p.season_id
          WHERE s.year = 2029`);
        return tx.$queryRawUnsafe(`SELECT p.number, p.extra_round_id
          FROM picks p JOIN seasons s ON s.id = p.season_id
          WHERE s.year = 2029`);
      });
      expect(found).toStrictEqual([{ number: 1, extra_round_id: null }]);
    });

    it("only creates and alters, and drops nothing but the check it widens", () => {
      const sql = statements(MIGRATION);
      const verbs = sql.map((each) => each.split(/\s+/)[0].toUpperCase());
      expect(
        verbs.filter((verb) => !["ALTER", "CREATE"].includes(verb)),
      ).toEqual([]);
      // `ON DELETE` and `ON UPDATE` of a foreign key are not statements.
      const rest = sql.join(";\n").replace(/ON (DELETE|UPDATE) \w+/g, "");
      expect(rest).not.toMatch(/\b(DELETE|UPDATE|TRUNCATE)\b/i);
      expect(rest.match(/\bDROP\s+\w+\s+\S+/gi)).toEqual([
        'DROP CONSTRAINT "picks_number_range",',
      ]);
    });
  },
);
