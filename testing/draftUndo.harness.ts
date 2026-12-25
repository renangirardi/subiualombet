// Drives the undo of a draft from a browser's side. Used with
// `@/testing/draftPage.harness`; the test file mocks `next/headers` and
// `next/cache` as that one asks.
import { vi } from "vitest";
import { undoDraftAction } from "@/app/draftActions";
import HomePage from "@/app/page";
import type { DraftId } from "@/lib/draft/draftState";
import { load } from "@/testing/draftPage.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

/** The draft whose order `/` hands to this browser, taken from the props. */
export async function shownDraft(browser: Browser): Promise<DraftId> {
  await load(browser);
  const tree = await HomePage({ searchParams: Promise.resolve({}) });
  const found = /"order":\{"year":(\d+),"startedAt":"([^"]+)"/.exec(
    JSON.stringify(tree),
  );
  if (!found) throw new Error("`/` hands down no order");
  return { year: Number(found[1]), startedAt: found[2] };
}

export function undoForm(
  years: (string | Blob)[],
  moments: (string | Blob)[],
): FormData {
  const data = new FormData();
  for (const year of years) data.append("year", year);
  for (const moment of moments) data.append("startedAt", moment);
  return data;
}

export function undo(browser: Browser, { year, startedAt }: DraftId) {
  switchTo(browser);
  return undoDraftAction(undoForm([String(year)], [startedAt]));
}

/** The undo buttons of the page, by the year each names. */
export const undoButtons = (html: string) =>
  [...html.matchAll(/Desfazer o sorteio de (\d+)<\/button>/g)].map((match) =>
    Number(match[1]),
  );

/** Every log line about a draft, parsed. The console must be spied on. */
export function draftLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"draft_'))
    .map((line) => JSON.parse(line));
}
