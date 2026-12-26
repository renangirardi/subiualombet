// Drives the picking of a draft from a browser's side. Used with
// `@/testing/draftPage.harness`; the test file mocks `next/headers` and
// `next/cache` as that one asks.
import { expect } from "vitest";
import { pickAction } from "@/app/draftActions";
import { insertNames } from "@/lib/db/names";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import { namesToSave } from "@/lib/names/nameSaving";
import { storeDraft } from "@/testing/draftBoard.harness";
import { NAMES, enterAll } from "@/testing/draftPage.harness";
import { draftLogs } from "@/testing/draftUndo.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

/** The stored order of the Brief's examples. */
export const ORDER = ["Caio", "Ana", "Duda", "Bia"];

export type Friends = Record<string, Browser>;

/** The four signed in, and the draft of 2027 stored in ORDER. */
export async function draftOf2027(
  year = 2027,
): Promise<{ friends: Friends; draft: DraftId }> {
  const browsers = await enterAll();
  const friends = Object.fromEntries(
    NAMES.map((name, index) => [name, browsers[index]]),
  );
  return { friends, draft: await addDraft(year) };
}

export async function addDraft(year: number): Promise<DraftId> {
  const season = await storeDraft(year, ORDER);
  return { year, startedAt: season.createdAt.toISOString() };
}

export function formOf(
  fields: Record<string, string | Blob | (string | Blob)[]>,
): FormData {
  const data = new FormData();
  for (const [key, values] of Object.entries(fields)) {
    for (const value of [values].flat()) data.append(key, value);
  }
  return data;
}

export function pickForm(draft: DraftId, number: number, name: string) {
  const { year, startedAt } = draft;
  return formOf({
    year: String(year),
    startedAt,
    number: String(number),
    name,
  });
}

/** Sends a pick of this name, registered first when it is a valid one. */
export async function pick(
  browser: Browser,
  draft: DraftId,
  number: number,
  name: string,
) {
  const cleaned = cleanPickName(name);
  if (cleaned.problem === null) {
    await insertNames(namesToSave([cleaned.name]));
  }
  switchTo(browser);
  return pickAction(pickForm(draft, number, name));
}

/** Saves these names as the draft's first turns, each by its owner. */
export async function picks(
  friends: Friends,
  draft: DraftId,
  names: string[],
  owners = ["Caio", "Ana", "Duda", "Bia", "Bia", "Duda", "Ana", "Caio"],
) {
  for (const [index, name] of names.entries()) {
    const answer = await pick(friends[owners[index]], draft, index + 1, name);
    expect(answer).toStrictEqual({ problem: null });
  }
}

/** Every stored pick in turn order, with who picked it. */
export async function storedPicks(year = 2027) {
  const rows = await getDb().pick.findMany({
    where: { season: { year } },
    orderBy: { number: "asc" },
    include: { seasonPlayer: { include: { user: true } } },
  });
  return rows.map(({ number, name, seasonPlayer }) => ({
    number,
    name,
    by: seasonPlayer.user.name,
  }));
}

/** The log lines about picks. The console must be spied on. */
export const pickLogs = () =>
  draftLogs().filter((line) => String(line.event).startsWith("draft_pick"));

/** The text a reader gets: without the pictures' stand-ins. */
const textOf = (markup: string) =>
  markup
    .replace(/<span [^>]*aria-hidden="true">[^<]*<\/span>/g, "")
    .replace(/<svg.*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** What a board says to the one who loaded it. */
export function readTurns(html: string) {
  const line = /<div id="draft-turn"[^>]*>(.*?)<\/div>/.exec(html)?.[1];
  return {
    turnLine: [...(line ?? "").matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((match) =>
      textOf(match[1]),
    ),
    button: html.includes('id="draft-pick-name"'),
    explanation: html.includes("Cada um escolhe um nome por vez"),
    /** Turn by turn: the friend, and the picked name after it, if any. */
    turns: [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, item]) =>
      [...item.matchAll(/<span(?![^>]*aria-hidden)[^>]*>([^<]+)<\/span>/g)].map(
        (match) => match[1],
      ),
    ),
  };
}
