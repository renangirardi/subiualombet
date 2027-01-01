// Forces two requests to cross on the disposable database: a trigger holds the
// first one's transaction open until the second is seen waiting on it, so that
// their order is the database's and not the clock's.
import { expect } from "vitest";
import { getDb } from "@/lib/db/getDb";

const LOCK = 4208;

const sql = (text: string) => getDb().$executeRawUnsafe(text);

/** What the sessions of this database that wait for a lock are waiting on. */
async function waits(): Promise<string[]> {
  const rows = await getDb().$queryRaw<{ wait_event: string }[]>`
    SELECT wait_event FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'
    ORDER BY wait_event`;
  return rows.map((row) => row.wait_event);
}

const seen = (expected: string[]) =>
  expect.poll(waits, { timeout: 4000 }).toEqual(expected);

/** Makes this statement wait, inside its own transaction, while we hold LOCK. */
export async function holdEach(moment: "BEFORE" | "AFTER", event: string) {
  await sql(`CREATE FUNCTION held() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock_shared(${LOCK});
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END $$`);
  await sql(`CREATE TRIGGER held ${moment} ${event}
    FOR EACH ROW EXECUTE FUNCTION held()`);
}

export async function releaseHolds() {
  await sql("DROP TRIGGER IF EXISTS held ON picks");
  await sql("DROP TRIGGER IF EXISTS held ON extra_rounds");
  await sql("DROP TRIGGER IF EXISTS held ON seasons");
  await sql("DROP TRIGGER IF EXISTS held ON season_players");
  await sql("DROP TRIGGER IF EXISTS held ON deaths");
  await sql("DROP TRIGGER IF EXISTS held ON unlisted_deaths");
  await sql("DROP TRIGGER IF EXISTS held ON famous_names");
  await sql("DROP FUNCTION IF EXISTS held()");
}

/**
 * Starts `first`, waits until the trigger holds it, starts `second`, waits
 * until it too is waiting, and only then lets both go. `secondWaitsOn` is
 * Postgres's name for what the second waits on: "transactionid" is the first
 * request's own transaction, "advisory" the trigger.
 */
export async function inOrder<A, B>(
  first: () => Promise<A>,
  second: () => Promise<B>,
  secondWaitsOn: "transactionid" | "advisory" = "transactionid",
): Promise<[A, B]> {
  const started = await getDb().$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${LOCK})`);
      const one = first();
      await seen(["advisory"]);
      const two = second();
      await seen(["advisory", secondWaitsOn]);
      return { one, two };
    },
    { timeout: 10_000 },
  );
  return Promise.all([started.one, started.two]);
}

/**
 * Starts `held`, waits until the trigger holds it, runs `other` to its end,
 * which waits for nothing, and only then lets `held` go.
 */
export async function whileHeld<A, B>(
  held: () => Promise<A>,
  other: () => Promise<B>,
): Promise<[A, B]> {
  const started = await getDb().$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${LOCK})`);
      const one = held();
      await seen(["advisory"]);
      return { one, other: await other() };
    },
    { timeout: 10_000 },
  );
  return [await started.one, started.other];
}

/**
 * Locks the season's row, starts the request, waits until it waits for the row,
 * runs `meanwhile` and only then lets go.
 */
export async function whileSeasonLocked<A>(
  request: () => Promise<A>,
  meanwhile: () => void,
): Promise<A> {
  const started = await getDb().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM seasons FOR UPDATE`;
      const one = request();
      await seen(["transactionid"]);
      meanwhile();
      return { one };
    },
    { timeout: 10_000 },
  );
  return started.one;
}
