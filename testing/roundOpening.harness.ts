// Drives the opening and the cancelling of extra rounds from a browser's side,
// over drafts written to the disposable database. Used by `*.db.test.ts` files
// that mock `next/headers` and `next/cache` as `@/testing/draftPage.harness`
// asks.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, vi } from "vitest";
import { cancelRoundAction, openRoundAction } from "@/app/extraRoundActions";
import { insertNames } from "@/lib/db/names";
import { getDb } from "@/lib/db/getDb";
import type { OverView } from "@/lib/draft/captain";
import type { DraftId } from "@/lib/draft/draftState";
import { namesToSave } from "@/lib/names/nameSaving";
import {
  FAMOUS,
  addPicks,
  captainPage,
  setCaptain,
} from "@/testing/captain.harness";
import { addDeath } from "@/testing/death.harness";
import { addDraft, formOf, type Friends } from "@/testing/draftPick.harness";
import { signInAt } from "@/testing/extraRoundExample.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { addUnlisted } from "@/testing/unlistedDeath.harness";

/** A moment given in São Paulo time, which is UTC-3 all year. */
export const saoPaulo = (local: string) => new Date(`${local}-03:00`);

/** When pick 20 was saved, unless a test says otherwise. */
export const TWENTIETH = saoPaulo("2026-12-31T20:00");
export const FEBRUARY_10 = saoPaulo("2027-02-10T12:00");

export async function savedTwentiethAt(createdAt: Date, year = 2027) {
  await getDb().pick.updateMany({
    where: { number: 20, season: { year } },
    data: { createdAt },
  });
}

type Options = { now?: Date; twentieth?: Date; picks?: number };

/** The four signed in now, and the draft of 2027 with its picks. */
export async function dryWorld(
  options: Options = {},
): Promise<{ friends: Friends; draft: DraftId }> {
  const { now = FEBRUARY_10, twentieth = TWENTIETH, picks = 20 } = options;
  const friends = await signInAt(now);
  const draft = await addDraft(2027);
  await addPicks(2027, picks);
  await savedTwentiethAt(twentieth);
  return { friends, draft };
}

/**
 * A complete draft with its names, four captains and both kinds of death, none
 * of them in January on a list. The clock is then an hour later, so that a row
 * written again would show a newer `updated_at`.
 */
export async function fullWorld() {
  const world = await dryWorld();
  await insertNames(namesToSave([...FAMOUS]));
  for (const turn of [1, 2, 3, 4]) await setCaptain(turn);
  await addDeath(4, "2027-02-01");
  await addDeath(2, "2027-02-03");
  await addUnlisted("Tim Maia", "2027-01-15");
  vi.setSystemTime(new Date(FEBRUARY_10.getTime() + 60 * 60 * 1000));
  return world;
}

/** Every row of every table but `extra_rounds`, whole, by table. */
export async function otherTables() {
  const db = getDb();
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT tablename::text AS name FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('extra_rounds', '_prisma_migrations')
    ORDER BY 1`;
  const found: Record<string, string[]> = {};
  for (const { name } of tables) {
    const rows = await db.$queryRawUnsafe<{ row: string }[]>(
      `SELECT to_jsonb(t)::text AS row FROM "${name}" t ORDER BY 1`,
    );
    found[name] = rows.map((each) => each.row);
  }
  return found;
}

export async function storedRounds(year = 2027) {
  const rows = await getDb().extraRound.findMany({
    where: { season: { year } },
    orderBy: { number: "asc" },
    include: { openedBy: true },
  });
  return rows.map(({ number, dryMonth, openedBy, createdAt }) => ({
    number,
    month: dryMonth,
    by: openedBy.name,
    openedAt: createdAt.toISOString(),
  }));
}

/** The number and month of each round. */
export const roundMonths = async () =>
  (await storedRounds()).map(({ number, month }) => [number, month]);

export function openForm({ year, startedAt }: DraftId, month: number) {
  return formOf({ year: String(year), startedAt, month: String(month) });
}

export function askOpening(browser: Browser, draft: DraftId, month: number) {
  switchTo(browser);
  return openRoundAction(openForm(draft, month));
}

export function cancelForm(
  { year, startedAt }: DraftId,
  number: number,
  openedAt: string,
) {
  const fields = { year: String(year), startedAt, number: String(number) };
  return formOf({ ...fields, openedAt });
}

export function askCancelling(
  browser: Browser,
  draft: DraftId,
  number: number,
  openedAt: string,
) {
  switchTo(browser);
  return cancelRoundAction(cancelForm(draft, number, openedAt));
}

/** When the stored round of this number was opened, as a page would send it. */
export async function openedAtOf(number: number) {
  const round = (await storedRounds()).find((each) => each.number === number);
  expect(round, `round ${number}`).toBeDefined();
  return round!.openedAt;
}

const textOf = (markup: string) =>
  markup
    .replace(/<svg.*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, "|")
    .split("|")
    .filter((part) => part.trim() !== "");

/**
 * The year page of 2027 as the server builds it: what its section of the extra
 * round says, in page order, and what its view holds for it.
 */
export async function yearPage(browser: Browser) {
  const tree = await captainPage(browser);
  const html = renderToStaticMarkup(tree);
  const section =
    /<section [^>]*aria-labelledby="extra-round-title">(.*?)<\/section>/.exec(
      html,
    )?.[1];
  const room = (
    tree as unknown as {
      props: { children: { props: { view: OverView; rounds?: unknown } } };
    }
  ).props.children.props;
  return {
    html,
    says: section === undefined ? null : textOf(section),
    offer: room.view.roundSection?.offer,
    open: room.view.roundSection?.open,
    hasActions: room.rounds !== undefined,
    sent: html + JSON.stringify(tree),
  };
}

/** Every log line about opening or cancelling, parsed; the console is spied. */
export function roundLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"extra_round_'))
    .map((line) => JSON.parse(line));
}
