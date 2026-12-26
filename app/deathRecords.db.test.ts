// Criteria 1 and 2 of docs/features/death-record.md, as the server holds them:
// the real sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findDeaths } from "@/lib/db/deaths";
import { getDb } from "@/lib/db/getDb";
import {
  chooseCaptain,
  draftWithPicks,
  openCaptains,
  readLists,
  storedCaptains,
} from "@/testing/captain.harness";
import {
  addDeath,
  deathLogs,
  NOON,
  recordDeath,
  removeDeath,
  storedDeaths,
  TODAY,
} from "@/testing/death.harness";
import { enter } from "@/testing/draftPage.harness";
import {
  alertOf,
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { correct, records } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can make one fail.
vi.mock("@/lib/db/deaths", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/deaths")>();
  return { ...actual, findDeaths: vi.fn(actual.findDeaths) };
});

const [, BIA] = FRIENDS;
const DONE = { problem: null };
const BUTTON = 'id="death-record"';
const NOT_YET =
  "As mortes de 2027 podem ser registradas a partir de 1º de janeiro.";

const marks = (html: string) =>
  [...html.matchAll(/Subiu a lomba em [\d/]+/g)].map(([mark]) => mark);
/** The list item of this name. */
const itemOf = (html: string, name: string) =>
  [...html.matchAll(/<li>(.*?)<\/li>/g)]
    .map(([, item]) => item)
    .find((item) => item.includes(`>${name}</span>`))!;

describe.skipIf(!testDatabaseUrl)("death-record on the server", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(findDeaths).mockClear();
  });

  const enterEva = () => {
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
    return enter("Eva", { email: "eva@example.com" });
  };

  const idOf = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  describe("criterion 1: where and who", () => {
    it.each(["Caio", "Ana", "Eva"])(
      "gives %s the button on /seasons/2027 with 20 picks, before and after choosing",
      async (name) => {
        const { friends, draft } = await draftWithPicks();
        const browser = name === "Eva" ? await enterEva() : friends[name];
        const before = await openCaptains(browser);
        expect(before).toContain(BUTTON);
        // Right below the heading of the lists, above them.
        expect(before).toMatch(
          /As quatro listas<\/h2><button id="death-record"[^>]*>(<svg.*?<\/svg>)Registrar morte<\/button>/,
        );
        for (const [chooser, turn] of [
          ["Caio", 1],
          ["Ana", 2],
        ] as const) {
          await chooseCaptain(friends[chooser], draft, turn);
        }
        expect(await openCaptains(browser)).toContain(BUTTON);
      },
    );

    it("has no button, sentence or mark with 19 picks", async () => {
      const { friends } = await draftWithPicks(19);
      const html = await openCaptains(friends.Caio);
      expect(html).not.toContain("Registrar morte");
      expect(html).not.toContain("podem ser registradas");
      expect(html).not.toContain("death-");
    });

    it.each([
      ["31 December 2026 at 23:59", "2027-01-01T02:59:00Z", false],
      ["1 January 2027 at 00:00", "2027-01-01T03:00:00Z", true],
    ])("on %s in São Paulo shows the right one", async (_, moment, open) => {
      vi.setSystemTime(new Date(moment));
      const { friends } = await draftWithPicks();
      const html = await openCaptains(friends.Caio);
      expect(html.includes(BUTTON)).toBe(open);
      expect(html.includes(`<p>${NOT_YET}</p>`)).toBe(!open);
    });

    it("still records for a year long past", async () => {
      vi.setSystemTime(new Date("2031-03-01T12:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      expect(await openCaptains(friends.Caio)).toContain(BUTTON);
      expect(
        await recordDeath(friends.Caio, draft, 1, "2027-03-01"),
      ).toStrictEqual(DONE);
    });

    it("has no button once all 20 deaths are recorded", async () => {
      const { friends } = await draftWithPicks();
      for (let turn = 1; turn <= 19; turn++) await addDeath(turn);
      expect(await openCaptains(friends.Caio)).toContain(BUTTON);
      await addDeath(20);
      const html = await openCaptains(friends.Caio);
      expect(html).not.toContain(BUTTON);
      expect(marks(html)).toHaveLength(20);
    });
  });

  describe("criterion 2: record a death", () => {
    it("stores one row with turn 1's pick, the date and Ana, changing no pick or captain", async () => {
      const { friends, draft } = await draftWithPicks();
      await chooseCaptain(friends.Ana, draft, 2);
      const picks = await records();
      const captains = await storedCaptains();
      logged.length = 0;
      vi.mocked(revalidatePath).mockClear();

      expect(await recordDeath(friends.Ana, draft, 1)).toStrictEqual(DONE);

      expect(await storedDeaths()).toStrictEqual([
        { number: 1, date: TODAY, by: "Ana" },
      ]);
      expect(await records()).toStrictEqual(picks);
      expect(await storedCaptains()).toStrictEqual(captains);
      // The page comes back with the answer, with no reload by hand.
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      const season = await getDb().season.findUniqueOrThrow({
        where: { year: 2027 },
      });
      expect(deathLogs()).toStrictEqual([
        {
          level: "info",
          event: "death_recorded",
          userId: await idOf("Ana"),
          seasonId: season.id,
          year: 2027,
          number: 1,
          date: TODAY,
        },
      ]);
      expect(logged.join()).not.toContain("Pelé");
    });

    it("shows Bia the mark under the name on her next load", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Ana, draft, 1);
      const html = await openCaptains(friends.Bia);
      expect(marks(html)).toEqual(["Subiu a lomba em 28/07/2027"]);
      expect(itemOf(html, "Pelé")).toContain("Subiu a lomba em 28/07/2027");
      expect(html).toContain(
        'aria-label="Desfazer o registro da morte de Pelé"',
      );
    });

    it("keeps the mark on the pick after Caio corrects the name to Pelê", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Ana, draft, 1);
      expect(
        await correct(friends.Caio, draft, 1, "Pelé", "Pelê"),
      ).toStrictEqual(DONE);
      const html = await openCaptains(friends.Bia);
      expect(itemOf(html, "Pelê")).toContain("Subiu a lomba em 28/07/2027");
      expect(html).not.toContain(">Pelé<");
    });

    it("lets a friend who is not a player record, for another's list", async () => {
      const { draft } = await draftWithPicks();
      const eva = await enterEva();
      expect(await recordDeath(eva, draft, 2)).toStrictEqual(DONE);
      expect(await storedDeaths()).toStrictEqual([
        { number: 2, date: TODAY, by: "Eva" },
      ]);
    });

    it("lets someone recorded as dead still be chosen as captain, marked after the captain", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Ana, draft, 1);
      expect(await chooseCaptain(friends.Caio, draft, 1)).toStrictEqual(DONE);
      const html = await openCaptains(friends.Caio);
      expect(itemOf(html, "Pelé")).toMatch(
        /^<span[^>]*>Pelé<\/span>.*Capitão.*Subiu a lomba em 28\/07\/2027/,
      );
      // The death's button and message leave the lists readable as before.
      expect(readLists(html)[0].names[0]).toStrictEqual({
        name: "Pelé",
        captain: true,
      });
    });

    it("keeps what a friend recorded once they are removed from the list", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordDeath(friends.Bia, draft, 4);
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      expect(await removeDeath(friends.Bia, draft, 4)).toStrictEqual(DONE);
      expect(await recordDeath(friends.Bia, draft, 5)).toStrictEqual(DONE);
      expect(await storedDeaths()).toStrictEqual([
        { number: 4, date: TODAY, by: "Bia" },
      ]);
    });
  });

  describe("edge case: the deaths cannot be read", () => {
    it("shows the unavailable view and logs draft_read_failed with the code alone", async () => {
      const { friends } = await draftWithPicks();
      vi.mocked(findDeaths).mockRejectedValueOnce(
        Object.assign(new Error("Pelé"), { code: "P1001" }),
      );
      logged.length = 0;
      const html = await openCaptains(friends.Caio);
      expect(alertOf(html)).not.toBeNull();
      expect(html).not.toContain("Listas e capitães de 2027");
      expect(logged.join()).toContain("draft_read_failed");
      expect(logged.join()).toContain("P1001");
      expect(logged.join()).not.toContain("Pelé");
    });
  });
});
