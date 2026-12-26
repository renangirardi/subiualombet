// Criteria 1, 2, 5 and 6 of docs/features/season-lists.md, as the server builds
// the pages: the four lists, who is told which captain, the way in from `/` and
// what never reaches the browser. The real sign-in, check, pages, actions and
// database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import styles from "@/components/auth/authViews.module.css";
import { getDb } from "@/lib/db/getDb";
import {
  FAMOUS,
  addPicks,
  chooseCaptain,
  draftWithPicks,
  namesOf,
  openCaptains,
  readLists,
  sentFor,
  setCaptain,
} from "@/testing/captain.harness";
import { enter, load } from "@/testing/draftPage.harness";
import { draftOf2027 } from "@/testing/draftPick.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { correct } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const [, BIA] = FRIENDS;
const ORDER = ["Caio", "Ana", "Duda", "Bia"];

const enterEva = () => {
  vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
  return enter("Eva", { email: "eva@example.com" });
};

/** Each list as `[friend, state, marked names]`. */
const marks = (html: string) =>
  readLists(html).map(({ friend, state, names }) => [
    friend,
    state,
    names.filter((each) => each.captain).map((each) => each.name),
  ]);

const namesIn = (html: string) =>
  readLists(html).map(({ friend, names }) => [
    friend,
    names.map((each) => each.name),
  ]);

const ALL_LISTS = ORDER.map((friend) => [friend, namesOf(friend)]);

async function recordIds(): Promise<string[]> {
  const db = getDb();
  return [
    ...(await db.user.findMany()),
    ...(await db.season.findMany()),
    ...(await db.seasonPlayer.findMany()),
    ...(await db.pick.findMany()),
  ].map((row) => row.id);
}

describe.skipIf(!testDatabaseUrl)("season-lists on the server", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  });

  describe("season-lists criterion 1: four lists", () => {
    it.each(["Caio", "Ana", "Eva"])(
      "shows %s four lists in draft order, each with its owner's five names",
      async (name) => {
        const { friends } = await draftWithPicks();
        const browser = name === "Eva" ? await enterEva() : friends[name];
        const html = await openCaptains(browser);
        expect(namesIn(html)).toStrictEqual(ALL_LISTS);
        const listed = readLists(html).flatMap((list) => list.names);
        expect(listed.map((each) => each.name).sort()).toEqual(
          [...FAMOUS].sort(),
        );
      },
    );

    it("shows a name corrected on the draft page on the next load", async () => {
      const { friends, draft } = await draftWithPicks();
      await setCaptain(1);
      await setCaptain(2);
      const answer = await correct(
        friends.Ana,
        draft,
        2,
        "Elis",
        "Elis Regina",
      );
      expect(answer).toStrictEqual({ problem: null });
      const ana = readLists(await openCaptains(friends.Caio))[1];
      expect(ana.names.map((each) => each.name)).toEqual([
        "Elis Regina",
        ...namesOf("Ana").slice(1),
      ]);
      // The corrected name is still her captain.
      expect(ana.names.filter((each) => each.captain)).toEqual([
        { name: "Elis Regina", captain: true },
      ]);
    });

    it.each([0, 19])(
      "sends with %i picks no list and no picked name",
      async (count) => {
        const { friends } = await draftOf2027();
        await addPicks(2027, count);
        for (const browser of [friends.Caio, await enterEva()]) {
          const sent = await sentFor(browser);
          expect(sent).toContain("O draft ainda não terminou.");
          expect(sent).not.toContain("As quatro listas");
          for (const name of FAMOUS) {
            expect(sent, name).not.toContain(`>${name}<`);
            expect(sent, name).not.toContain(`"${name}"`);
          }
        }
      },
    );

    it("keeps the list of a friend since removed from the allowed ones", async () => {
      await draftWithPicks();
      const eva = await enterEva();
      expect(namesIn(await openCaptains(eva))[3]).toStrictEqual([
        "Bia",
        namesOf("Bia"),
      ]);
    });
  });

  describe("season-lists criterion 2: captains marked, and no hint", () => {
    it("shows Caio, before choosing, no mark and who has a captain", async () => {
      const { friends } = await draftWithPicks();
      await setCaptain(2);
      await setCaptain(3);
      const html = await openCaptains(friends.Caio);
      expect(namesIn(html)).toStrictEqual(ALL_LISTS);
      expect(marks(html)).toStrictEqual([
        ["Caio", "Ainda não escolheu", []],
        ["Ana", "Já escolheu", []],
        ["Duda", "Já escolheu", []],
        ["Bia", "Ainda não escolheu", []],
      ]);
    });

    // Each of the three others, on an early or a late turn of theirs.
    it.each([
      [2, 3, 20],
      [2, 19, 4],
      [2, 19, 20],
      [18, 3, 4],
      [18, 3, 20],
      [18, 19, 4],
      [18, 19, 20],
    ])(
      "sends Caio, before choosing, the same for turns %i, %i and %i as for 2, 3 and 4",
      async (...others) => {
        const { friends } = await draftWithPicks();
        for (const turn of [2, 3, 4]) await setCaptain(turn);
        const before = await sentFor(friends.Caio);
        await getDb().seasonPlayer.updateMany({
          data: { captainPickId: null },
        });
        for (const turn of others) await setCaptain(turn);
        expect(await sentFor(friends.Caio)).toBe(before);
      },
    );

    it("marks exactly Caio's, Ana's and Duda's once Caio chooses turn 1", async () => {
      const { friends, draft } = await draftWithPicks();
      await setCaptain(2);
      await setCaptain(3);
      const answer = await chooseCaptain(friends.Caio, draft, 1);
      expect(answer).toStrictEqual({ problem: null });
      expect(marks(await openCaptains(friends.Caio))).toStrictEqual([
        ["Caio", null, ["Pelé"]],
        ["Ana", null, ["Elis"]],
        ["Duda", null, ["Cartola"]],
        ["Bia", "Ainda não escolheu", []],
      ]);
    });

    it("marks for Eva, who is not a player, each captain there is", async () => {
      await draftWithPicks();
      await setCaptain(18);
      expect(marks(await openCaptains(await enterEva()))).toStrictEqual([
        ["Caio", "Ainda não escolheu", []],
        ["Ana", null, [FAMOUS[17]]],
        ["Duda", "Ainda não escolheu", []],
        ["Bia", "Ainda não escolheu", []],
      ]);
    });

    it.each(["Caio", "Bia", "Eva"])(
      "shows %s one mark in each list once all four have chosen",
      async (name) => {
        const { friends } = await draftWithPicks();
        for (const turn of [8, 7, 6, 5]) await setCaptain(turn);
        const browser = name === "Eva" ? await enterEva() : friends[name];
        expect(marks(await openCaptains(browser))).toStrictEqual(
          [8, 7, 6, 5].map((turn, place) => [
            ORDER[place],
            null,
            [FAMOUS[turn - 1]],
          ]),
        );
      },
    );

    it("sends no turn number once Caio has chosen", async () => {
      const { friends } = await draftWithPicks();
      const before = await sentFor(friends.Caio);
      const turns = [...before.matchAll(/"number":(\d+)/g)].map((m) =>
        Number(m[1]),
      );
      expect(turns).toEqual([1, 8, 9, 16, 17]);
      await setCaptain(1);
      expect(await sentFor(friends.Caio)).not.toContain('"number":');
    });
  });

  describe("season-lists criterion 4: only the page with lists is wide", () => {
    it.each([
      [20, true],
      [19, false],
    ])("with %i picks takes the wide form: %s", async (count, wide) => {
      const { friends } = await draftWithPicks(count);
      const html = await openCaptains(friends.Caio);
      const main = /<main class="([^"]*)"/.exec(html)![1].split(" ");
      expect(styles.wide).toBeTruthy();
      expect(main).toContain(styles.view);
      expect(main.includes(styles.wide)).toBe(wide);
    });
  });

  describe("season-lists criterion 5: the way in from `/`", () => {
    const links = (html: string) =>
      [
        ...html.matchAll(/<a [^>]*href="(\/seasons\/[^"]*)"[^>]*>(.*?)<\/a>/g),
      ].map((m) => [m[2].replace(/<svg.*?<\/svg>|<!-- -->/g, ""), m[1]]);
    const DRAFT = ["Abrir o draft de 2027", "/seasons/2027/draft"];
    const LISTS = ["Listas e capitães de 2027", "/seasons/2027"];

    it.each([
      [0, [DRAFT]],
      [1, [DRAFT, LISTS]],
      [20, [DRAFT, LISTS]],
    ])("sends with %i picks these links: %j", async (count, expected) => {
      const { friends } = await draftOf2027();
      await addPicks(2027, count);
      expect(links(await load(friends.Ana))).toEqual(expected);
    });

    it("sends neither link with no order", async () => {
      const ana = await enter("Ana");
      expect(links(await load(ana))).toEqual([]);
    });
  });

  describe("season-lists criterion 6: private", () => {
    // Their normalized forms differ from them.
    it.each([
      ["before Caio's choice", "Caio", [2]],
      ["after Caio's choice", "Caio", [1, 2]],
      ["for someone who is not a player", "Eva", [1, 2]],
    ])("sends no email, id or normalized name %s", async (_, who, turns) => {
      const { friends, draft } = await draftWithPicks();
      await correct(friends.Ana, draft, 2, "Elis", "Zélia Duncan");
      for (const turn of turns) await setCaptain(turn);
      const browser = who === "Eva" ? await enterEva() : friends[who];
      const sent = await sentFor(browser);
      expect(sent).toContain(">Zélia Duncan<");
      expect(sent).not.toContain("zelia duncan");
      expect(sent).not.toContain("normalized");
      expect(sent).not.toContain("@");
      for (const id of await recordIds()) expect(sent).not.toContain(id);
    });

    it("sends `/` no picked name after all 20 and the captains", async () => {
      const { friends } = await draftWithPicks();
      for (const turn of [1, 2, 3, 4]) await setCaptain(turn);
      const tree = await HomePage({ searchParams: Promise.resolve({}) });
      const sent = (await load(friends.Ana)) + JSON.stringify(tree);
      expect(sent).toContain('href="/seasons/2027"');
      for (const name of FAMOUS) {
        expect(sent, name).not.toContain(`>${name}<`);
        expect(sent, name).not.toContain(`"${name}"`);
      }
    });
  });
});
