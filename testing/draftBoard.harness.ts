// Opens a year's draft page from a browser's side. Used with
// `@/testing/draftPage.harness`; the test file mocks `next/headers` and
// `next/cache` as that one asks.
import { renderToStaticMarkup } from "react-dom/server";
import DraftPage from "@/app/seasons/[year]/draft/page";
import { getDb } from "@/lib/db/getDb";
import { addSeason } from "@/testing/draft.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

export type Query = Record<string, string | string[]>;

/** The page of `/seasons/<segment>/draft`, as the server builds it. */
export function draftPage(
  browser: Browser,
  segment: string,
  query: Query = {},
) {
  switchTo(browser);
  // The page takes no query; it is passed as Next.js would pass it.
  const props = {
    params: Promise.resolve({ year: segment }),
    searchParams: Promise.resolve(query),
  };
  return DraftPage(props);
}

export async function openBoard(
  browser: Browser,
  segment: string,
  query?: Query,
): Promise<string> {
  return renderToStaticMarkup(await draftPage(browser, segment, query));
}

/** What the markup of the board says, round by round. */
export function readBoard(html: string) {
  const rounds = [
    ...html.matchAll(
      /<h2 [^>]*>([^<]*)<\/h2>(<p>Rodada extra<\/p>)?(<p>[^<]*<\/p>)?<\/div><ol [^>]*start="(\d+)"[^>]*>(.*?)<\/ol>/g,
    ),
  ];
  const names = (markup: string) =>
    [...markup.matchAll(/<span>([^<]*)<\/span><\/li>/g)].map((m) => m[1]);
  /** The titles of the rounds marked as extra; absent when there is none. */
  const extra = rounds.filter(([, , mark]) => mark).map(([, title]) => title);
  return {
    ...(extra.length > 0 && { extra }),
    heading: /<h1>([^<]*)<\/h1>/.exec(html)?.[1] ?? null,
    starter:
      /<span>Quem começa:<\/span>.*?<span>([^<]*)<\/span><\/span>/.exec(
        html,
      )?.[1] ?? null,
    rounds: rounds.map(([, title]) => title),

    reversed: rounds.map(([, , , note]) => note === "<p>Ordem inversa</p>"),
    starts: rounds.map(([, , , , start]) => Number(start)),
    names: rounds.map(([, , , , , items]) => names(items)),
  };
}

/** The draft of this year, in the order of these names, all signed in before. */
export async function storeDraft(year: number, names: string[]) {
  const users = await getDb().user.findMany();
  const idOf = (name: string) =>
    users.find((user) => user.email === `${name.toLowerCase()}@example.com`)!
      .id;
  return addSeason(year, names.map(idOf));
}
