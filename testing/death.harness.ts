// Drives the recording and the undoing of deaths from a browser's side, over the
// drafts of `captain.harness.ts`. Used by `*.db.test.ts` files that mock
// `next/headers` and `next/cache` as `@/testing/draftPage.harness` asks.
import { vi } from "vitest";
import { recordDeathAction, removeDeathAction } from "@/app/deathActions";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import { formOf } from "@/testing/draftPick.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

/** The day of the Brief's examples, at noon in São Paulo. */
export const TODAY = "2027-07-28";
export const NOON = new Date("2027-07-28T15:00:00Z");

export function deathForm(
  { year, startedAt }: DraftId,
  number: number,
  date = TODAY,
) {
  return formOf({
    year: String(year),
    startedAt,
    number: String(number),
    date,
  });
}

export function recordDeath(
  browser: Browser,
  draft: DraftId,
  number: number,
  date?: string,
) {
  switchTo(browser);
  return recordDeathAction(deathForm(draft, number, date));
}

export function removeDeath(
  browser: Browser,
  draft: DraftId,
  number: number,
  date?: string,
) {
  switchTo(browser);
  return removeDeathAction(deathForm(draft, number, date));
}

/** Every stored death of the year, by turn, with who recorded it. */
export async function storedDeaths(year = 2027) {
  const rows = await getDb().death.findMany({
    where: { pick: { season: { year } } },
    orderBy: { pick: { number: "asc" } },
    include: { pick: true, recordedBy: true },
  });
  return rows.map(({ pick, diedOn, recordedBy }) => ({
    number: pick.number,
    date: diedOn.toISOString().slice(0, 10),
    by: recordedBy.name,
  }));
}

/** Writes a death straight to the database, as recorded by this friend. */
export async function addDeath(
  number: number,
  date = TODAY,
  by = "Ana",
  year = 2027,
) {
  const db = getDb();
  const pick = await db.pick.findFirstOrThrow({
    where: { number, season: { year } },
  });
  const user = await db.user.findUniqueOrThrow({
    where: { email: `${by.toLowerCase()}@example.com` },
  });
  return db.death.create({
    data: {
      pickId: pick.id,
      diedOn: new Date(`${date}T00:00:00.000Z`),
      recordedByUserId: user.id,
    },
  });
}

/** Every log line about a death, parsed. The console must be spied on. */
export function deathLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"death_'))
    .map((line) => JSON.parse(line));
}
