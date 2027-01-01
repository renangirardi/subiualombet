// Criteria 1 and 2 of docs/features/extra-round-opening.md: which month the year
// page offers, to the millisecond in São Paulo, what a request for it gets at
// that same moment, and what counts as points. The real sign-in, check, page,
// actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { todayOfGame } from "@/lib/draft/death";
import { addDeath, removeDeath } from "@/testing/death.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import { enter, load } from "@/testing/draftPage.harness";
import { pick, readTurns } from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { FRIENDS, LIST } from "@/testing/googleSignIn.harness";
import {
  FEBRUARY_10,
  TWENTIETH,
  askCancelling,
  askOpening,
  dryWorld,
  openedAtOf,
  roundMonths,
  saoPaulo,
  yearPage,
} from "@/testing/roundOpening.harness";
import { addUnlisted } from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const FAILED = { problem: "failed" };
const EXPIRED = { problem: "expired" };

const offerText = (month: string, number: number, until: string) =>
  `Nenhum ponto registrado em ${month}. Vocês podem abrir a rodada ${number} até ${until}, e cada um escolhe mais um nome.`;

const MONTHS = ["", "janeiro", "fevereiro", "março"];
MONTHS[11] = "novembro";

const JANUARY = { month: 1, until: "28/02/2027" };
const FEBRUARY = { month: 2, until: "31/03/2027" };
const MARCH = { month: 3, until: "30/04/2027" };
const NOVEMBER = { month: 11, until: "31/12/2027" };

type Row = [
  twentieth: string,
  now: string,
  offer: { month: number; until: string } | null,
  /** Where there is no offer: a month asked for, and what it gets. */
  refused?: [month: number, answer: { problem: string }],
];

const PICKED = "2026-12-31T20:00";

const TABLE: Row[] = [
  [PICKED, "2027-01-31T23:59:59.999", null, [1, FAILED]],
  [PICKED, "2027-02-01T00:00", JANUARY],
  [PICKED, "2027-02-28T23:59:59.999", JANUARY],
  [PICKED, "2027-03-01T00:00", FEBRUARY],
  ["2027-01-15T12:00", "2027-02-01T00:00", null, [1, FAILED]],
  ["2027-01-31T23:59:59.999", "2027-03-01T00:00", FEBRUARY],
  ["2027-02-01T00:00", "2027-03-01T00:00", null, [2, FAILED]],
  ["2027-02-01T00:00", "2027-04-01T00:00", MARCH],
  [PICKED, "2027-12-01T00:00", NOVEMBER],
  [PICKED, "2028-01-01T00:00", null, [11, EXPIRED]],
];

describe.skipIf(!testDatabaseUrl)("extra-round-opening: the month", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(FEBRUARY_10);
  });

  describe("extra-round-opening criterion 1: the month", () => {
    it("reads the table's moments in São Paulo time", () => {
      const moment = saoPaulo("2027-01-31T23:59:59.999");
      expect(moment.toISOString()).toBe("2027-02-01T02:59:59.999Z");
      expect(todayOfGame(moment)).toBe("2027-01-31");
    });

    it.each(TABLE)(
      "with pick 20 at %s and now %s, the page and the request agree",
      async (twentieth, now, offer, refused) => {
        const { friends, draft } = await dryWorld({
          now: saoPaulo(now),
          twentieth: saoPaulo(twentieth),
        });
        const page = await yearPage(friends.Ana);
        if (offer) {
          const { month, until } = offer;
          expect(page.says).toEqual([
            "Rodada extra",
            offerText(MONTHS[month], 6, until),
            "Abrir a rodada 6",
          ]);
          expect(await askOpening(friends.Ana, draft, month)).toEqual(DONE);
          expect(await roundMonths()).toEqual([[6, month]]);
        } else {
          expect(page.says).toBeNull();
          expect(page.hasActions).toBe(false);
          const [month, answer] = refused!;
          expect(await askOpening(friends.Ana, draft, month)).toEqual(answer);
          expect(await roundMonths()).toEqual([]);
        }
      },
    );

    it("expires January when February's confirmation is sent on 1 March, and opens no round", async () => {
      const { friends, draft } = await dryWorld({
        now: saoPaulo("2027-02-28T23:59:59.999"),
      });
      expect((await yearPage(friends.Ana)).offer?.month).toBe(1);
      vi.setSystemTime(saoPaulo("2027-03-01T00:00"));
      expect(await askOpening(friends.Ana, draft, 1)).toEqual(EXPIRED);
      expect(await roundMonths()).toEqual([]);
    });
  });

  describe("extra-round-opening criterion 2: no points", () => {
    it("withdraws January's offer for a death of turn 4 on 31 January, and undoing brings it back", async () => {
      const { friends, draft } = await dryWorld();
      await addDeath(4, "2027-01-31");
      expect((await yearPage(friends.Ana)).says).toBeNull();
      expect(await askOpening(friends.Ana, draft, 1)).toEqual({
        problem: "had_points",
      });
      expect(await roundMonths()).toEqual([]);
      await removeDeath(friends.Bia, draft, 4, "2027-01-31");
      expect((await yearPage(friends.Ana)).offer?.month).toBe(1);
    });

    it.each([
      ["a death on a list dated 1 February", () => addDeath(4, "2027-02-01")],
      [
        "a death outside the lists dated 15 January",
        () => addUnlisted("Tim Maia", "2027-01-15"),
      ],
    ])("keeps January's offer with %s", async (_, record) => {
      const { friends, draft } = await dryWorld();
      await record();
      expect((await yearPage(friends.Ana)).offer?.month).toBe(1);
      expect(await askOpening(friends.Ana, draft, 1)).toEqual(DONE);
      expect(await roundMonths()).toEqual([[6, 1]]);
    });

    it.each([
      ["a death of turn 21 on 30 April: no offer", true],
      ["no death: April's round 7", false],
    ])("counts an extra name, with %s", async (_, died) => {
      const now = saoPaulo("2027-05-10T12:00");
      const { friends, draft } = await dryWorld({ now });
      await openExtraRound(6, 1);
      await addExtraPick(21, "Gal Costa", saoPaulo("2027-02-05T12:00"));
      if (died) await addDeath(21, "2027-04-30");
      const page = await yearPage(friends.Ana);
      if (died) {
        expect(page.says).toBeNull();
        expect(await askOpening(friends.Ana, draft, 4)).toEqual({
          problem: "had_points",
        });
        expect(await roundMonths()).toEqual([[6, 1]]);
      } else {
        expect(page.offer).toEqual({
          number: 7,
          month: 4,
          until: "2027-05-31",
        });
        expect(await askOpening(friends.Ana, draft, 4)).toEqual(DONE);
        expect(await roundMonths()).toEqual([
          [6, 1],
          [7, 4],
        ]);
      }
    });

    it("opens February's round 7 while round 6 is at turn 22, which stays Duda's", async () => {
      const now = saoPaulo("2027-03-01T12:00");
      const { friends, draft } = await dryWorld({ now });
      await openExtraRound(6, 1);
      await addExtraPick(21, "Gal Costa", saoPaulo("2027-02-05T12:00"));
      expect((await yearPage(friends.Ana)).offer).toMatchObject({
        number: 7,
        month: 2,
      });
      expect(await askOpening(friends.Ana, draft, 2)).toEqual(DONE);
      expect(await pick(friends.Bia, draft, 22, "Nara Leão")).toEqual({
        problem: "failed",
      });
      expect(
        readTurns(await openBoard(friends.Duda, "2027")).turnLine,
      ).toContain("É a sua vez!");
      expect(await pick(friends.Duda, draft, 22, "Nara Leão")).toEqual(DONE);
    });

    it("shows Eva, who does not play, no section, and fails both her requests", async () => {
      const { draft } = await dryWorld();
      await openExtraRound(6, 1);
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(FRIENDS[1], "eva@example.com"));
      const eva = await enter("Eva", { email: "eva@example.com" });
      const page = await yearPage(eva);
      expect(page.says).toBeNull();
      expect(page.hasActions).toBe(false);
      expect(page.sent).not.toContain("roundSection");
      expect(await askOpening(eva, draft, 1)).toEqual(FAILED);
      expect(await askCancelling(eva, draft, 6, await openedAtOf(6))).toEqual(
        FAILED,
      );
      expect(await roundMonths()).toEqual([[6, 1]]);
    });

    it.each([
      ["the month had points", () => addDeath(4, "2027-01-31"), {}],
      [
        "the draft is too recent",
        async () => undefined,
        { twentieth: saoPaulo("2027-01-15T12:00") },
      ],
      ["the draft is not complete", async () => undefined, { picks: 19 }],
    ])(
      "says nothing on the three pages when %s",
      async (_, record, options) => {
        const { friends } = await dryWorld(options);
        await record();
        const year = await yearPage(friends.Ana);
        expect(year.says).toBeNull();
        expect(year.hasActions).toBe(false);
        expect(year.sent).not.toContain("roundSection");
        const others = [
          await openBoard(friends.Ana, "2027"),
          await load(friends.Ana),
        ];
        for (const html of others) {
          expect(html).not.toMatch(/Abrir a rodada|Rodada extra/);
        }
      },
    );

    it("offers nothing on `/` or the draft page when the year page has an offer", async () => {
      const { friends } = await dryWorld({ twentieth: TWENTIETH });
      expect((await yearPage(friends.Ana)).offer).toBeDefined();
      expect(await openBoard(friends.Ana, "2027")).not.toContain(
        "Abrir a rodada",
      );
      expect(await load(friends.Ana)).not.toContain("Abrir a rodada");
      expect(await getDb().extraRound.count()).toBe(0);
    });
  });
});
