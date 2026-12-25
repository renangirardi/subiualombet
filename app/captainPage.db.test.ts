// Criterion 1 of docs/features/captain-choice.md: what the server sends for
// each case of "What the page shows", who is let in, and the way in from the
// draft page. The real sign-in, check, pages and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findCaptainSeason } from "@/lib/db/captains";
import { getDb } from "@/lib/db/getDb";
import { findSeasons } from "@/lib/db/seasons";
import {
  FAMOUS,
  addPicks,
  captainPage,
  draftWithPicks,
  namesOf,
  openCaptains,
  readCaptains,
  setCaptain,
} from "@/testing/captain.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import { enter } from "@/testing/draftPage.harness";
import {
  addDraft,
  draftOf2027,
  type Friends,
} from "@/testing/draftPick.harness";
import {
  FRIENDS,
  LIST,
  alertOf,
  logged,
  redirectOf,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: counted, and wrapped so that a test can act before one.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, findSeasons: vi.fn(actual.findSeasons) };
});
vi.mock("@/lib/db/captains", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/captains")>();
  return { ...actual, findCaptainSeason: vi.fn(actual.findCaptainSeason) };
});
const { findCaptainSeason: find } =
  await vi.importActual<typeof import("@/lib/db/captains")>(
    "@/lib/db/captains",
  );

const [, BIA] = FRIENDS;
const TO_BOARD = "/seasons/2027/draft";
const UNAVAILABLE = "draft_read_failed";

const readErrors = () =>
  logged.filter((line) => line.includes(UNAVAILABLE)).length;

describe.skipIf(!testDatabaseUrl)("captain-choice: the captains' page", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(findSeasons).mockClear();
    vi.mocked(findCaptainSeason).mockReset().mockImplementation(find);
  });

  const enterEva = () => {
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
    return enter("Eva", { email: "eva@example.com" });
  };

  describe("criterion 1: each case of what the page shows", () => {
    it.each(["abc", "02027", "1999", "2101", "2027.0", "", "%3Cb%3E"])(
      "says of %j that it is of no draft",
      async (segment) => {
        const { friends } = await draftWithPicks();
        vi.mocked(findSeasons).mockClear();
        const html = await openCaptains(friends.Caio, segment);
        expect(readCaptains(html)).toMatchObject({
          headings: ["Capitães"],
          links: ["/"],
        });
        expect(html).toContain("Este endereço não é de nenhum draft.");
        expect(html).toContain("Voltar ao início");
        expect(findSeasons).not.toHaveBeenCalled();
      },
    );

    it("says that 2028 has no draft", async () => {
      const { friends } = await draftWithPicks();
      const html = await openCaptains(friends.Caio, "2028");
      expect(readCaptains(html)).toMatchObject({
        headings: ["Capitães de 2028"],
        links: ["/"],
      });
      expect(html).toContain("Não há ordem sorteada para 2028.");
    });

    it.each([0, 19])(
      "says with %i picks that the draft is not over, asking for no captain",
      async (count) => {
        const { friends } = await draftWithPicks(count);
        const html = await openCaptains(friends.Caio);
        expect(readCaptains(html)).toStrictEqual({
          headings: ["Capitães de 2027"],
          own: null,
          buttons: [],
          friends: [],
          links: [TO_BOARD, "/"],
        });
        expect(html).toContain(
          "O draft ainda não terminou. Os capitães são escolhidos depois do último nome.",
        );
        expect(html).toContain("Abrir o draft de 2027");
        expect(findCaptainSeason).not.toHaveBeenCalled();
      },
    );

    it.each([
      ["Caio", [1, 8, 9, 16, 17]],
      ["Ana", [2, 7, 10, 15, 18]],
      ["Bia", [4, 5, 12, 13, 20]],
    ])(
      "criterion 2: offers %s their own five names and no other",
      async (name, turns) => {
        const { friends } = await draftWithPicks();
        const html = await openCaptains(friends[name]);
        expect(readCaptains(html)).toStrictEqual({
          headings: ["Capitães de 2027"],
          own: null,
          buttons: turns,
          friends: ["Caio", "Ana", "Duda", "Bia"].map((friend) => [
            friend,
            "Ainda não escolheu",
          ]),
          links: [TO_BOARD, "/"],
        });
        for (const each of FAMOUS) {
          expect(html.includes(`>${each}<`), each).toBe(
            namesOf(name).includes(each),
          );
        }
      },
    );

    it("shows a player with a captain the captain, with no button", async () => {
      const { friends } = await draftWithPicks();
      await setCaptain(8);
      const shown = readCaptains(await openCaptains(friends.Caio));
      expect(shown.own).toContain("Xuxa");
      expect(shown.buttons).toEqual([]);
    });

    it("ignores a query string", async () => {
      const { friends } = await draftWithPicks();
      const plain = await openCaptains(friends.Caio);
      const query = { year: "2030", error: "failed" };
      expect(await openCaptains(friends.Caio, "2027", query)).toBe(plain);
    });

    it("works in 2029 for the draft of 2027", async () => {
      await draftWithPicks();
      vi.setSystemTime(new Date("2029-03-01T12:00:00Z"));
      const later = await enter("Caio");
      expect(readCaptains(await openCaptains(later)).buttons).toHaveLength(5);
    });
  });

  describe.each([
    ["someone not signed in", () => new Map<string, string>()],
    [
      "a friend removed from the list",
      (friends: Friends) => {
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
        return friends.Bia;
      },
    ],
  ])("criterion 1: %s", (_, visitor) => {
    it.each(["2027", "2028", "abc"])(
      "is sent to `/` from %s, with no query for a draft",
      async (year) => {
        const { friends } = await draftWithPicks();
        const browser = visitor(friends);
        vi.mocked(findSeasons).mockClear();
        const to = await redirectOf(async () => {
          await captainPage(browser, year);
        });
        expect(to).toBe("/");
        expect(findSeasons).not.toHaveBeenCalled();
        expect(findCaptainSeason).not.toHaveBeenCalled();
      },
    );
  });

  describe("criterion 1: what cannot be read", () => {
    it.each([
      ["the draft", () => vi.mocked(findSeasons)],
      ["the captains", () => vi.mocked(findCaptainSeason)],
    ])("shows the unavailable view when %s fails", async (_, query) => {
      const { friends } = await draftWithPicks();
      query().mockRejectedValueOnce(
        Object.assign(new Error("Pelé"), { code: "P1001" }),
      );
      logged.length = 0;
      const html = await openCaptains(friends.Caio);
      expect(alertOf(html)).not.toBeNull();
      expect(html).not.toContain("Capitães de 2027");
      expect(html).not.toContain("draft-captain");
      expect(readErrors()).toBe(1);
      expect(logged.join()).toContain("P1001");
      expect(logged.join()).not.toContain("Pelé");
    });

    it.each([
      ["deleted", async () => {}],
      [
        "replaced",
        async () => {
          vi.setSystemTime(Date.now() + 60_000);
          await addDraft(2027);
        },
      ],
    ])(
      "shows the unavailable view when the season is %s between the two reads",
      async (_, after) => {
        const { friends } = await draftWithPicks();
        vi.mocked(findCaptainSeason).mockImplementationOnce(((year: number) =>
          (async () => {
            const db = getDb();
            await db.pick.deleteMany();
            await db.season.deleteMany();
            await after();
            return find(year);
          })()) as typeof find);
        logged.length = 0;
        const html = await openCaptains(friends.Caio);
        expect(alertOf(html)).not.toBeNull();
        expect(html).not.toContain("Seu capitão");
        expect(readErrors()).toBe(1);
      },
    );
  });

  describe("criterion 1: the way in, on the draft page", () => {
    const LINK = 'href="/seasons/2027"';

    it("links to the captains with 20 picks, between the turn line and the way back", async () => {
      const { friends } = await draftWithPicks();
      const html = await openBoard(friends.Caio, "2027");
      const at = html.indexOf(LINK);
      expect(at).toBeGreaterThan(html.indexOf('id="draft-turn"'));
      expect(at).toBeLessThan(html.indexOf('href="/"'));
      expect(html).toContain("Capitães de 2027");
    });

    it("has no such link with 19 picks", async () => {
      const { friends } = await draftOf2027();
      await addPicks(2027, 19);
      const html = await openBoard(friends.Caio, "2027");
      expect(html).not.toContain(LINK);
      expect(html).not.toContain("Capitães");
    });

    it("links for someone who is not a player too", async () => {
      await draftWithPicks();
      const eva = await enterEva();
      expect(await openBoard(eva, "2027")).toContain(LINK);
    });
  });
});
