// Criteria 1 and 2 of docs/features/unlisted-death.md, as the server holds them:
// the real sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { findUnlistedDeaths } from "@/lib/db/unlistedDeaths";
import {
  chooseCaptain,
  draftWithPicks,
  openCaptains,
  storedCaptains,
} from "@/testing/captain.harness";
import { addDeath, NOON, storedDeaths, TODAY } from "@/testing/death.harness";
import {
  alertOf,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { records } from "@/testing/pickCorrection.harness";
import {
  AFTER,
  enterEva,
  exampleDraft,
  scoreboardFor,
} from "@/testing/scoreboardExample.harness";
import {
  addUnlisted,
  readUnlisted,
  recordUnlisted,
  removeUnlisted,
  storedUnlisted,
  unlistedLogs,
} from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can make one fail.
vi.mock("@/lib/db/unlistedDeaths", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/db/unlistedDeaths")>();
  return { ...actual, findUnlistedDeaths: vi.fn(actual.findUnlistedDeaths) };
});

const DONE = { problem: null };
const SENTENCE =
  "Quem subiu a lomba sem estar em nenhuma lista. Não vale pontos.";

describe.skipIf(!testDatabaseUrl)("unlisted-death on the server", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(findUnlistedDeaths).mockClear();
  });

  const idOf = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  describe("criterion 1: where and who", () => {
    it.each(["Caio", "Ana", "Eva"])(
      "gives %s the section after As quatro listas, with the sentence, button and empty text",
      async (name) => {
        const { friends } = await draftWithPicks();
        const browser = name === "Eva" ? await enterEva() : friends[name];
        const html = await openCaptains(browser);
        expect(html).toMatch(
          new RegExp(
            `As quatro listas</h2>.*?</section><section[^>]*><h2>Fora das listas</h2><p>${SENTENCE}</p><button id="unlisted-record"[^>]*>(<svg.*?</svg>)Registrar outra pessoa</button>`,
          ),
        );
        expect(html).toContain("<p>Ninguém por enquanto.</p>");
      },
    );

    it("gives nobody the section with 19 picks", async () => {
      const { friends } = await draftWithPicks(19);
      const html = await openCaptains(friends.Caio);
      expect(html).not.toContain("Fora das listas");
      expect(html).not.toContain("unlisted-");
    });

    it.each([
      ["31 December 2026 at 23:59", "2027-01-01T02:59:00Z", false],
      ["1 January 2027 at 00:00", "2027-01-01T03:00:00Z", true],
    ])("on %s in São Paulo decides the section", async (_, moment, there) => {
      vi.setSystemTime(new Date(moment));
      const { friends } = await draftWithPicks();
      const html = await openCaptains(friends.Caio);
      expect(readUnlisted(html) !== null).toBe(there);
    });

    it.each([
      ["31 December 2026 at 23:59", "2027-01-01T02:59:00Z", "failed", 0],
      ["1 January 2027 at 00:00", "2027-01-01T03:00:00Z", null, 1],
    ])(
      "answers a record of 1 January sent by hand on %s",
      async (_, moment, problem, rows) => {
        vi.setSystemTime(new Date(moment));
        const { friends, draft } = await draftWithPicks();
        expect(
          await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-01-01"),
        ).toStrictEqual({ problem });
        expect(await storedUnlisted()).toHaveLength(rows);
      },
    );

    it("still shows and takes records in a year long past", async () => {
      vi.setSystemTime(new Date("2031-03-01T12:00:00Z"));
      const { friends, draft } = await draftWithPicks();
      expect(
        await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-12-31"),
      ).toStrictEqual(DONE);
      expect(readUnlisted(await openCaptains(friends.Caio))).toEqual([
        "Tim Maia",
      ]);
    });
  });

  describe("criterion 2: record", () => {
    it("stores one row with the cleaned name, date, season and Ana, and changes nothing else", async () => {
      const { friends, draft } = await draftWithPicks();
      await chooseCaptain(friends.Ana, draft, 2);
      await addDeath(1);
      const before = {
        picks: await records(),
        captains: await storedCaptains(),
        deaths: await storedDeaths(),
        names: await getDb().famousName.findMany(),
      };
      logged.length = 0;
      vi.mocked(console.info).mockClear();
      vi.mocked(revalidatePath).mockClear();

      expect(
        await recordUnlisted(friends.Ana, draft, "  Tim   Maia "),
      ).toStrictEqual(DONE);

      const season = await getDb().season.findUniqueOrThrow({
        where: { year: 2027 },
      });
      expect(await getDb().unlistedDeath.findMany()).toStrictEqual([
        expect.objectContaining({
          seasonId: season.id,
          name: "Tim Maia",
          normalizedName: "tim maia",
          diedOn: new Date("2027-07-28T00:00:00Z"),
          recordedByUserId: await idOf("Ana"),
        }),
      ]);
      expect({
        picks: await records(),
        captains: await storedCaptains(),
        deaths: await storedDeaths(),
        names: await getDb().famousName.findMany(),
      }).toStrictEqual(before);
      // The page comes back with the answer, with no reload by hand.
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      expect(unlistedLogs()).toStrictEqual([
        {
          level: "info",
          event: "unlisted_death_recorded",
          userId: await idOf("Ana"),
          seasonId: season.id,
          year: 2027,
          date: TODAY,
        },
      ]);
      expect(logged.join().toLowerCase()).not.toContain("tim");
    });

    it("shows Bia the name, its mark and its undo on her next load, and no recorder", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia");
      const html = await openCaptains(friends.Bia);
      expect(readUnlisted(html)).toEqual(["Tim Maia"]);
      const section = html.slice(html.indexOf("Fora das listas"));
      expect(section).toContain("Subiu a lomba em 28/07/2027");
      expect(section).toContain(
        'aria-label="Desfazer o registro da morte de Tim Maia"',
      );
      expect(section).not.toContain("Ana");
      expect(section).not.toContain("Ninguém por enquanto.");
    });

    it("lists the latest date first and, on one date, the first recorded first", async () => {
      const { friends, draft } = await draftWithPicks();
      await recordUnlisted(friends.Ana, draft, "Tim Maia");
      await recordUnlisted(friends.Ana, draft, "Jô Soares", "2027-03-01");
      await recordUnlisted(friends.Ana, draft, "Ary Toledo");
      expect(readUnlisted(await openCaptains(friends.Bia))).toEqual([
        "Tim Maia",
        "Ary Toledo",
        "Jô Soares",
      ]);
    });

    it("lets a friend who is not a player record and undo", async () => {
      const { draft } = await draftWithPicks();
      const eva = await enterEva();
      expect(await recordUnlisted(eva, draft, "Tim Maia")).toStrictEqual(DONE);
      expect(await storedUnlisted()).toStrictEqual([
        { name: "Tim Maia", date: TODAY, by: "Eva" },
      ]);
      expect(await removeUnlisted(eva, draft, "Tim Maia")).toStrictEqual(DONE);
      expect(await storedUnlisted()).toEqual([]);
    });

    it("leaves the scoreboard identical to what it was", async () => {
      vi.setSystemTime(AFTER);
      const { friends, draft } = await exampleDraft();
      const before = await scoreboardFor(friends.Caio);
      expect(before!.friends).toHaveLength(4);
      await recordUnlisted(friends.Caio, draft, "Tim Maia", "2027-07-28");
      await addUnlisted("Jô Soares", "2027-12-31");
      expect(readUnlisted(await openCaptains(friends.Caio))).toHaveLength(2);
      expect(await scoreboardFor(friends.Caio)).toStrictEqual(before);
    });
  });

  describe("edge case: these deaths cannot be read", () => {
    it("shows the unavailable view and logs draft_read_failed with the code alone", async () => {
      const { friends } = await draftWithPicks();
      vi.mocked(findUnlistedDeaths).mockRejectedValueOnce(
        Object.assign(new Error("Tim Maia"), { code: "P1001" }),
      );
      logged.length = 0;
      const html = await openCaptains(friends.Caio);
      expect(alertOf(html)).not.toBeNull();
      expect(html).not.toContain("Listas e capitães de 2027");
      expect(logged.join()).toContain("draft_read_failed");
      expect(logged.join()).toContain("P1001");
      expect(logged.join()).not.toContain("Tim Maia");
    });
  });
});
