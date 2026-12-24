// Criteria 1 to 3 of docs/features/draft-order.md, end to end over a real
// Postgres: the real sign-in, check, page, action and database. Only Google and
// Next's request scope are fake.
import { revalidatePath } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { addSeason, seasons, stored } from "@/testing/draft.harness";
import {
  DONE,
  FAILED,
  NAMES,
  confirm,
  enter,
  enterAll,
  load,
  nameOf,
  read,
  storedNames,
} from "@/testing/draftPage.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const [, BIA] = FRIENDS;

describe.skipIf(!testDatabaseUrl)("draft order", () => {
  useTestDatabase();
  // The clock starts on 31 December 2025 in São Paulo: 2026 is suggested.
  setUpSignInWorld();

  describe("criterion 1: who is in", () => {
    it("lists Ana and Caio in list order, two missing, with no start button", async () => {
      await enter("Caio");
      const ana = await enter("Ana");
      const html = await load(ana);
      expect(read(html).joined).toEqual(["Ana", "Caio"]);
      expect(html).toContain("<p>Já entraram:</p>");
      expect(html).toContain("<p>Faltam 2 amigos.</p>");
      expect(html).not.toContain("Sortear a ordem");
      expect(html).not.toContain("<img");
    });

    it("neither names nor counts a record whose address is not listed", async () => {
      await getDb().user.create({
        data: { email: "eva@example.com", name: "Eva", signedInAt: new Date() },
      });
      await enter("Ana");
      await enter("Bia");
      const caio = await enter("Caio");
      const html = await load(caio);
      expect(read(html).joined).toEqual(["Ana", "Bia", "Caio"]);
      expect(html).toContain("<p>Falta 1 amigo.</p>");
      expect(html).not.toContain("Eva");
    });

    it("offers the start to all four once the last friend signs in", async () => {
      for (const browser of await enterAll()) {
        const html = await load(browser);
        expect(read(html).button).toEqual([2026]);
        expect(html).toContain(
          "Os quatro amigos já entraram. Qualquer um pode fazer o sorteio.",
        );
      }
    });

    it("counts only the new address of a friend replaced before the start", async () => {
      const [ana] = await enterAll();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const html = await load(ana);
      expect(read(html).joined).toEqual(["Ana", "Caio", "Duda"]);
      expect(html).toContain("<p>Falta 1 amigo.</p>");
      expect(await confirm(ana, 2026)).toEqual(FAILED);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
    });
  });

  describe("criterion 2: the right year", () => {
    it.each([
      ["2026-12-01T02:59:59Z", 2026, [2026, 2027]],
      ["2026-12-01T03:00:00Z", 2027, [2026, 2027]],
      ["2027-01-01T02:59:59Z", 2027, [2026, 2027]],
      ["2027-01-01T03:00:00Z", 2027, [2027, 2028]],
    ])("at %s preselects %i of %j", async (moment, suggested, radios) => {
      vi.setSystemTime(new Date(moment));
      const [ana] = await enterAll();
      const shown = read(await load(ana));
      expect(shown.radios).toEqual(radios);
      expect(shown.checked).toEqual([suggested]);
      expect(shown.button).toEqual([suggested]);
      expect(shown.order).toEqual([]);
    });

    // In June 2026 the suggested year is 2026 and the other one 2027.
    it.each([
      ["the suggested year", [2026], [2026], []],
      ["both years", [2026, 2027], [2026], []],
      ["the other year", [2027], [2027], [2026]],
      ["neither year", [], [], [2026]],
    ])("with %s started", async (_, started, order, button) => {
      vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
      const browsers = await enterAll();
      const ids = (await getDb().user.findMany()).map((user) => user.id);
      for (const year of started) await addSeason(year, ids);
      const shown = read(await load(browsers[0]));
      expect(shown.order).toEqual(order);
      expect(shown.button).toEqual(button);
      expect(shown.radios).toEqual(started.length ? [] : [2026, 2027]);
    });

    it("shows no older order on 1 March 2027 and offers 2027 and 2028", async () => {
      vi.setSystemTime(new Date("2027-03-01T12:00:00Z"));
      const [ana] = await enterAll();
      const ids = (await getDb().user.findMany()).map((user) => user.id);
      await addSeason(2026, ids);
      const shown = read(await load(ana));
      expect(shown.order).toEqual([]);
      expect(shown.radios).toEqual([2027, 2028]);
      expect(shown.checked).toEqual([2027]);
      expect((await seasons()).map((season) => season.year)).toEqual([2026]);
    });

    it("keeps this year's order on 1 December and adds next year's start", async () => {
      vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
      const [ana] = await enterAll();
      await addSeason(
        2026,
        (await getDb().user.findMany()).map((user) => user.id),
      );
      const shown = read(await load(ana));
      expect(shown.order).toEqual([2026]);
      expect(shown.button).toEqual([2027]);
    });

    it("leaves an unstarted year offered and drops the old order on 1 January", async () => {
      vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
      const [ana] = await enterAll();
      await addSeason(
        2026,
        (await getDb().user.findMany()).map((user) => user.id),
      );
      const shown = read(await load(ana));
      expect(shown.order).toEqual([]);
      expect(shown.button).toEqual([2027]);
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
    });
  });

  describe("criterion 3: confirm, then start", () => {
    it("saves one season with the starter and each friend once, positions 1 to 4", async () => {
      const [, , caio] = await enterAll();
      expect(await confirm(caio, 2026)).toEqual(DONE);
      const [season, ...others] = await seasons();
      expect(others).toEqual([]);
      expect(season.year).toBe(2026);
      expect(await nameOf(season.startedByUserId)).toBe("Caio");
      expect(season.players.map((p) => p.position)).toEqual([1, 2, 3, 4]);
      expect((await storedNames(2026)).sort()).toEqual(NAMES);
      expect(revalidatePath).toHaveBeenCalledWith("/");
    });

    it("shows all four the same stored order on every later load", async () => {
      const browsers = await enterAll();
      await confirm(browsers[0], 2026);
      const names = await storedNames(2026);
      for (const browser of [...browsers, ...browsers]) {
        const shown = read(await load(browser));
        expect(shown.order).toEqual([2026]);
        expect(shown.players).toEqual(names);
        expect(shown.button).toEqual([]);
      }
    });

    it("saves the other year when the starter picks it", async () => {
      const [ana] = await enterAll();
      expect(await confirm(ana, 2025)).toEqual(DONE);
      expect((await seasons()).map((season) => season.year)).toEqual([2025]);
      const shown = read(await load(ana));
      expect(shown.order).toEqual([2025]);
      expect(shown.button).toEqual([2026]);
    });

    it("logs the start with ids and the year, and no name", async () => {
      const [ana] = await enterAll();
      await confirm(ana, 2026);
      const [season] = await seasons();
      const lines = vi.mocked(console.info).mock.calls.map(([line]) => line);
      const drafts = lines.filter((line) => String(line).includes('"draft_'));
      expect(drafts.map((line) => JSON.parse(String(line)))).toEqual([
        {
          level: "info",
          event: "draft_started",
          userId: season.startedByUserId,
          seasonId: season.id,
          year: 2026,
        },
      ]);
    });
  });
});
