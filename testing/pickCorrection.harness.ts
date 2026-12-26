// Drives the correction of a picked name from a browser's side. Used with
// `@/testing/draftPage.harness`; the test file mocks `next/headers` and
// `next/cache` as that one asks.
import { expect } from "vitest";
import { correctAction } from "@/app/draftActions";
import { getDb } from "@/lib/db/getDb";
import { insertNames } from "@/lib/db/names";
import type { DraftId } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import { turnPosition } from "@/lib/draft/turnPosition";
import { namesToSave } from "@/lib/names/nameSaving";
import { openBoard } from "@/testing/draftBoard.harness";
import {
  ORDER,
  draftOf2027,
  formOf,
  picks,
  type Friends,
} from "@/testing/draftPick.harness";
import { draftLogs } from "@/testing/draftUndo.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

export function correctionForm(
  draft: DraftId,
  number: number,
  current: string,
  name: string,
) {
  const { year, startedAt } = draft;
  return formOf({
    year: String(year),
    startedAt,
    number: String(number),
    current,
    name,
  });
}

/** Sends a correction to this name, registered first when it is a valid one. */
export async function correct(
  browser: Browser,
  draft: DraftId,
  number: number,
  current: string,
  name: string,
) {
  const cleaned = cleanPickName(name);
  if (cleaned.problem === null) {
    await insertNames(namesToSave([cleaned.name]));
  }
  switchTo(browser);
  return correctAction(correctionForm(draft, number, current, name));
}

/** Who picks in this turn, in the Brief's stored order. */
export const ownerOf = (turn: number) => ORDER[turnPosition(turn) - 1];

/** The draft of 2027 with these names as its first turns. */
export async function draftWith(names: string[]) {
  const world = await draftOf2027();
  const owners = names.map((_, index) => ownerOf(index + 1));
  await picks(world.friends, world.draft, names, owners);
  return world;
}

/** Every pick's whole record, year by year and in turn order. */
export const records = () =>
  getDb().pick.findMany({
    orderBy: [{ season: { year: "asc" } }, { number: "asc" }],
  });

export async function idOf(name: string): Promise<string> {
  const email = `${name.toLowerCase()}@example.com`;
  return (await getDb().user.findUniqueOrThrow({ where: { email } })).id;
}

/** The log lines about corrections. The console must be spied on. */
export const correctionLogs = () =>
  draftLogs().filter((line) =>
    String(line.event).startsWith("draft_correction"),
  );

/** The correction buttons of a board's markup: the turn and the longer name. */
export const buttonsOf = (html: string) =>
  [
    ...html.matchAll(
      /<button id="draft-correct-(\d+)"[^>]*aria-label="([^"]*)"/g,
    ),
  ].map((match) => [Number(match[1]), match[2]] as const);

/** The turns with a button on the page each of these friends loads. */
export async function turnsWithButton(
  friends: Friends,
  year = "2027",
): Promise<Record<string, number[]>> {
  const found: Record<string, number[]> = {};
  for (const [name, browser] of Object.entries(friends)) {
    const html = await openBoard(browser, year);
    // Guards against reading a page that is not the board.
    expect(html).toContain(`<h1>Draft de ${year}</h1>`);
    found[name] = buttonsOf(html).map(([turn]) => turn);
  }
  return found;
}
