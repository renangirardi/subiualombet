// Drives `/names` and its action from a browser's side, over the real sign-in
// and database. The test file that imports this mocks `next/headers` with
// `@/testing/fakeNextRequest`, `next/cache`, and `useRouter`.
import { renderToStaticMarkup } from "react-dom/server";
import { vi } from "vitest";
import { addNamesAction, removeNameAction } from "@/app/nameActions";
import NamesPage from "@/app/names/page";
import { getDb } from "@/lib/db/getDb";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

/** A sending as a browser or a hand-made request makes it. */
export function sendingOf(...values: (string | Blob)[]): FormData {
  const data = new FormData();
  for (const value of values) data.append("names", value);
  return data;
}

export function addNames(browser: Browser, text: string) {
  switchTo(browser);
  return addNamesAction(sendingOf(text));
}

/** A removal as a browser or a hand-made request makes it. */
export function removalOf(...values: (string | Blob)[]): FormData {
  const data = new FormData();
  for (const value of values) data.append("name", value);
  return data;
}

export function removeName(browser: Browser, name: string) {
  switchTo(browser);
  return removeNameAction(removalOf(name));
}

/** The page of `/names`, as the server builds it. */
export function namesPage(browser: Browser) {
  switchTo(browser);
  return NamesPage();
}

export async function openNames(browser: Browser): Promise<string> {
  return renderToStaticMarkup(await namesPage(browser));
}

/** The names the markup of `/names` lists, in its order. */
export const listed = (html: string) =>
  [...html.matchAll(/<li>([^<]*)<\/li>/g)].map((match) => match[1]);

/** Every stored row, in the order of the normalized names. */
export const storedRows = () =>
  getDb().famousName.findMany({ orderBy: { normalizedName: "asc" } });

export const storedNames = async () =>
  (await storedRows()).map((row) => row.name);

/** Every log line about names, parsed. The console must be spied on. */
export function nameLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"names_'))
    .map((line) => JSON.parse(line));
}

/** Runs with a table gone, as when it cannot be read, and then puts it back. */
export async function withoutTable<T>(
  table: "users" | "famous_names" | "seasons",
  run: () => Promise<T>,
): Promise<T> {
  const rename = (from: string, to: string) =>
    getDb().$executeRawUnsafe(`ALTER TABLE ${from} RENAME TO ${to}`);
  await rename(table, `${table}_away`);
  try {
    return await run();
  } finally {
    await rename(`${table}_away`, table);
  }
}
