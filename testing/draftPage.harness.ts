// Drives `/` and the start of a draft from a browser's side, over the real
// sign-in and database. The test file that imports this mocks `next/headers`
// with `@/testing/fakeNextRequest`, and `next/cache`.
import { startDraftAction } from "@/app/draftActions";
import { getDb } from "@/lib/db/getDb";
import { seasons } from "@/testing/draft.harness";
import { jar } from "@/testing/fakeNextRequest";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { logged, signIn, visit } from "@/testing/googleSignIn.harness";

export const NAMES = ["Ana", "Bia", "Caio", "Duda"];
export const FAILED = { failed: true };
export const DONE = { failed: false };

type Profile = { name?: string; email?: string };

/** A new browser of this friend, who is recorded by the first page load. */
export async function enter(
  name: string,
  profile: Profile = {},
): Promise<Browser> {
  jar.clear();
  const email = profile.email ?? `${name.toLowerCase()}@example.com`;
  await signIn({ email, email_verified: true, name: profile.name ?? name });
  await visit();
  return new Map(jar);
}

export async function enterAll(): Promise<Browser[]> {
  const browsers = [];
  for (const name of NAMES) browsers.push(await enter(name));
  return browsers;
}

export function form(...years: (string | Blob)[]): FormData {
  const data = new FormData();
  for (const year of years) data.append("year", year);
  return data;
}

export function confirm(browser: Browser, year: number) {
  switchTo(browser);
  return startDraftAction(form(String(year)));
}

export function load(browser: Browser) {
  switchTo(browser);
  return visit();
}

const all = (html: string, pattern: RegExp) =>
  [...html.matchAll(pattern)].map((match) => match[1]);

/** What the draft section of `/` says. */
export function read(html: string) {
  return {
    order: all(html, /<h2[^>]*>Ordem do draft de (\d+)<\/h2>/g).map(Number),
    players: all(html, /<span>([^<]*)<\/span><\/li>/g),
    joined: all(html, /<li>([^<]*)<\/li>/g),
    button: all(html, /Sortear a ordem de (\d+)<\/button>/g).map(Number),
    radios: all(html, /<input type="radio"[^>]*value="(\d+)"/g).map(Number),
    checked: all(
      html,
      /<input type="radio"[^>]*checked=""[^>]*value="(\d+)"/g,
    ).map(Number),
  };
}

/** The fill class of each picture that stands for a photo, in page order. */
export const fills = (html: string) =>
  all(html, /<li><span class="([^"]*)" aria-hidden="true">/g).map((classes) =>
    classes.split(" ").at(-1)!,
  );

export const nameOf = async (userId: string) =>
  (await getDb().user.findUniqueOrThrow({ where: { id: userId } })).name;

/** The names of a stored season's players, by position. */
export async function storedNames(year: number): Promise<string[]> {
  const season = (await seasons()).find((each) => each.year === year)!;
  return Promise.all(season.players.map((player) => nameOf(player.userId)));
}

/** The log lines about drafts, as the console was given them. */
export function events(): string[] {
  return logged.filter((line) => line.includes('"draft_'));
}
