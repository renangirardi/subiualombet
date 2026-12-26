// Drives the recording and the undoing of the deaths of people in no list from a
// browser's side, over the drafts of `captain.harness.ts`. Used by
// `*.db.test.ts` files that mock `next/headers` and `next/cache` as
// `@/testing/draftPage.harness` asks.
import { vi } from "vitest";
import {
  recordUnlistedDeathAction,
  removeUnlistedDeathAction,
} from "@/app/unlistedDeathActions";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import { normalizePickName } from "@/lib/draft/pickName";
import { TODAY } from "@/testing/death.harness";
import { formOf } from "@/testing/draftPick.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

export function unlistedForm(
  { year, startedAt }: DraftId,
  name: string,
  date = TODAY,
) {
  return formOf({ year: String(year), startedAt, name, date });
}

export function recordUnlisted(
  browser: Browser,
  draft: DraftId,
  name: string,
  date?: string,
) {
  switchTo(browser);
  return recordUnlistedDeathAction(unlistedForm(draft, name, date));
}

export function removeUnlisted(
  browser: Browser,
  draft: DraftId,
  name: string,
  date?: string,
) {
  switchTo(browser);
  return removeUnlistedDeathAction(unlistedForm(draft, name, date));
}

/** Every stored record of the year, first recorded first, with who did it. */
export async function storedUnlisted(year = 2027) {
  const rows = await getDb().unlistedDeath.findMany({
    where: { season: { year } },
    orderBy: { createdAt: "asc" },
    include: { recordedBy: true },
  });
  return rows.map(({ name, diedOn, recordedBy }) => ({
    name,
    date: diedOn.toISOString().slice(0, 10),
    by: recordedBy.name,
  }));
}

/** Writes a record straight to the database, as made by this friend. */
export async function addUnlisted(
  name: string,
  date = TODAY,
  by = "Ana",
  year = 2027,
  createdAt?: Date,
) {
  const db = getDb();
  const season = await db.season.findUniqueOrThrow({ where: { year } });
  const user = await db.user.findUniqueOrThrow({
    where: { email: `${by.toLowerCase()}@example.com` },
  });
  return db.unlistedDeath.create({
    data: {
      seasonId: season.id,
      name,
      normalizedName: normalizePickName(name),
      diedOn: new Date(`${date}T00:00:00.000Z`),
      recordedByUserId: user.id,
      createdAt,
    },
  });
}

/** Every log line about such a death, parsed. The console must be spied on. */
export function unlistedLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"unlisted_death_'))
    .map((line) => JSON.parse(line));
}

/** The names of the section, in page order, out of the page's markup. */
export function readUnlisted(html: string) {
  const section = /<h2>Fora das listas<\/h2>(.*?)<\/section>/.exec(html)?.[1];
  if (section === undefined) return null;
  return [...section.matchAll(/<li[^>]*><span[^>]*>([^<]*)<\/span>/g)].map(
    ([, name]) => name,
  );
}
