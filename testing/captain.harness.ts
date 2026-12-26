// Drives the choice of captains from a browser's side, over drafts written
// straight to the disposable database. Used by `*.db.test.ts` files that mock
// `next/headers` and `next/cache` as `@/testing/draftPage.harness` asks.
import { renderToStaticMarkup } from "react-dom/server";
import { vi } from "vitest";
import { captainAction } from "@/app/captainActions";
import SeasonPage from "@/app/seasons/[year]/page";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import { turnPosition } from "@/lib/draft/turnPosition";
import { draftOf2027, formOf, type Friends } from "@/testing/draftPick.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";

/** Twenty names, turn by turn, none of them part of another. */
export const FAMOUS = [
  "Pelé",
  "Elis",
  "Cartola",
  "Dercy",
  "Zico",
  "Gal",
  "Nara",
  "Xuxa",
  "Ziraldo",
  "Rita",
  "Lula",
  "Marta",
  "Ivete",
  "Chico",
  "Sandy",
  "Roberto",
  "Fernanda",
  "Erasmo",
  "Alcione",
  "Ney",
];
/** The turns of each friend in the order Caio, Ana, Duda, Bia. */
export const TURNS: Record<string, number[]> = {
  Caio: [1, 8, 9, 16, 17],
  Ana: [2, 7, 10, 15, 18],
  Duda: [3, 6, 11, 14, 19],
  Bia: [4, 5, 12, 13, 20],
};
export const namesOf = (friend: string) =>
  TURNS[friend].map((turn) => FAMOUS[turn - 1]);

/** Saves the first `count` picks of a stored draft, each for its own player. */
export async function addPicks(year: number, count = 20) {
  const season = await getDb().season.findUniqueOrThrow({
    where: { year },
    include: { players: true },
  });
  await getDb().pick.createMany({
    data: FAMOUS.slice(0, count).map((name, index) => ({
      seasonId: season.id,
      seasonPlayerId: season.players.find(
        (player) => player.position === turnPosition(index + 1),
      )!.id,
      number: index + 1,
      name,
      normalizedName: name.toLowerCase(),
    })),
  });
}

/** The four signed in, and the draft of the year stored with its picks. */
export async function draftWithPicks(
  count = 20,
  year = 2027,
): Promise<{ friends: Friends; draft: DraftId }> {
  const world = await draftOf2027(year);
  await addPicks(year, count);
  return world;
}

/** Stores the pick of this turn as its owner's captain. */
export async function setCaptain(turn: number, year = 2027) {
  const pick = await getDb().pick.findFirstOrThrow({
    where: { number: turn, season: { year } },
  });
  await getDb().seasonPlayer.update({
    where: { id: pick.seasonPlayerId },
    data: { captainPickId: pick.id },
  });
}

/** Every stored captain of the year, by turn, with whose it is. */
export async function storedCaptains(year = 2027) {
  const players = await getDb().seasonPlayer.findMany({
    where: { season: { year }, captainPickId: { not: null } },
    include: { user: true, captainPick: true },
  });
  return players
    .map(({ user, captainPick }) => ({
      by: user.name,
      number: captainPick!.number,
    }))
    .sort((a, b) => a.number - b.number);
}

export function captainForm({ year, startedAt }: DraftId, number: number) {
  return formOf({ year: String(year), startedAt, number: String(number) });
}

export function chooseCaptain(
  browser: Browser,
  draft: DraftId,
  number: number,
) {
  switchTo(browser);
  return captainAction(captainForm(draft, number));
}

/** The page of `/seasons/<segment>`, as the server builds it. */
export function captainPage(
  browser: Browser,
  segment = "2027",
  query: Record<string, string> = {},
) {
  switchTo(browser);
  // The page takes no query; it is passed as Next.js would pass it.
  const props = {
    params: Promise.resolve({ year: segment }),
    searchParams: Promise.resolve(query),
  };
  return SeasonPage(props);
}

export async function openCaptains(
  browser: Browser,
  segment?: string,
  query?: Record<string, string>,
) {
  return renderToStaticMarkup(await captainPage(browser, segment, query));
}

/** All the server sends for the page: the markup and every prop. */
export async function sentFor(browser: Browser, segment?: string) {
  const tree = await captainPage(browser, segment);
  return renderToStaticMarkup(tree) + JSON.stringify(tree);
}

const textOf = (markup: string) =>
  markup
    .replace(/<span [^>]*aria-hidden="true">[^<]*<\/span>/g, "")
    .replace(/<svg.*?<\/svg>/g, "")
    .replace(/<img[^>]*>/g, "")
    .replace(/<[^>]+>/g, "|")
    .split("|")
    .filter((part) => part.trim() !== "");

/** The four lists of the page: whose each is, the state said, and the names. */
export function readLists(html: string) {
  const section =
    /As quatro listas<\/h2>(.*?)<\/section>/.exec(html)?.[1] ?? "";
  return section
    .split(/<h3[^>]*>/)
    .slice(1)
    .map((list) => ({
      friend: list.slice(0, list.indexOf("</h3>")),
      state: /<p>Capitão: ([^<]*)<\/p>/.exec(list)?.[1] ?? null,
      names: [...list.matchAll(/<li>(.*?)<\/li>/g)].map((m) => {
        const [name, mark] = textOf(m[1]);
        return { name, captain: mark === "Capitão" };
      }),
    }));
}

/** What the page says of the captains to the one who loaded it. */
export function readCaptains(html: string) {
  return {
    headings: [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((m) => m[1]),
    own: /<p id="draft-captain"[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? null,
    /** The turns with a button, in page order. */
    buttons: [...html.matchAll(/id="draft-captain-(\d+)"/g)].map((m) =>
      Number(m[1]),
    ),
    /** Each friend, and their captain's name or the state. */
    friends: readLists(html).map(({ friend, state, names }) => [
      friend,
      names.find((each) => each.captain)?.name ?? state,
    ]),
    links: [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]),
  };
}

/** Every log line about a captain, parsed. The console must be spied on. */
export function captainLogs(): Record<string, unknown>[] {
  return [console.info, console.warn, console.error]
    .flatMap((write) => vi.mocked(write).mock.calls)
    .map(([line]) => String(line))
    .filter((line) => line.includes('"captain_'))
    .map((line) => JSON.parse(line));
}
