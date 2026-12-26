import type { NameRow } from "@/lib/names/nameSaving";
import { getDb } from "./getDb";

/** Every registered name, in no particular order. */
export async function findNames(): Promise<string[]> {
  const rows = await getDb().famousName.findMany({ select: { name: true } });
  return rows.map((row) => row.name);
}

/** The registered spelling of a normalized name, or null when none has it. */
export async function findName(normalizedName: string): Promise<string | null> {
  const row = await getDb().famousName.findUnique({
    where: { normalizedName },
    select: { name: true },
  });
  return row?.name ?? null;
}

/**
 * Saves the rows whose normalized name is not there yet, in one statement and in
 * the order given, and returns the normalized names it took. When it fails,
 * nothing of it is saved.
 */
export async function insertNames(rows: NameRow[]): Promise<string[]> {
  const inserted = await getDb().famousName.createManyAndReturn({
    data: rows,
    skipDuplicates: true,
    select: { normalizedName: true },
  });
  return inserted.map((row) => row.normalizedName);
}

/**
 * Deletes the row with exactly this spelling, in one statement, and returns how
 * many went: none when it had already gone. Picks keep their own copy.
 */
export async function deleteName(name: string): Promise<number> {
  const { count } = await getDb().famousName.deleteMany({ where: { name } });
  return count;
}
