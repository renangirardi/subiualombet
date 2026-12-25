// Criterion 5 of docs/features/draft-order.md: one draft per year, whatever
// arrives. The real sign-in, check, page, action and database.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { createSeason } from "@/lib/db/seasons";
import { seasons, stored } from "@/testing/draft.harness";
import {
  DONE,
  FAILED,
  confirm,
  enter,
  enterAll,
  events,
  form,
  load,
  nameOf,
  read,
  storedNames,
} from "@/testing/draftPage.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { startDraftAction } from "./draftActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can hold a save back.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, createSeason: vi.fn(actual.createSeason) };
});
const { createSeason: save } =
  await vi.importActual<typeof import("@/lib/db/seasons")>("@/lib/db/seasons");

const [ANA] = FRIENDS;

describe.skipIf(!testDatabaseUrl)(
  "draft order: starts that race or are refused",
  () => {
    useTestDatabase();
    // The clock starts on 31 December 2025 in São Paulo: 2026 is suggested.
    setUpSignInWorld();
    beforeEach(() => {
      vi.mocked(createSeason).mockImplementation(save);
      vi.mocked(revalidatePath).mockClear();
    });

    describe("criterion 5: one draft per year, whatever arrives", () => {
      /** Holds every save until the test lets it run. */
      function holdSaves() {
        const held: { userId: string; release: () => Promise<unknown> }[] = [];
        vi.mocked(createSeason).mockImplementation(
          (season) =>
            new Promise((resolve, reject) => {
              const release = () => {
                const saving = save(season);
                saving.then(resolve, reject);
                return saving;
              };
              held.push({ userId: season.startedByUserId, release });
            }),
        );
        return held;
      }

      it.each(["Ana", "Bia"])(
        "keeps one draft, seen by both, when %s loses a simultaneous start",
        async (loser) => {
          const [ana, bia] = await enterAll();
          const held = holdSaves();
          const answers = [confirm(ana, 2026), confirm(bia, 2026)];
          await vi.waitFor(() => expect(held).toHaveLength(2));
          const named = await Promise.all(
            held.map(async (h) => ({ ...h, name: await nameOf(h.userId) })),
          );
          const winner = named.find((h) => h.name !== loser)!;
          expect(await winner.release()).toEqual(expect.any(String));
          expect(
            await named.find((h) => h.name === loser)!.release(),
          ).toBeNull();

          expect(await Promise.all(answers)).toEqual([DONE, DONE]);
          expect(await stored()).toEqual({ seasons: 1, players: 4 });
          const [season] = await seasons();
          expect(season.startedByUserId).toBe(winner.userId);
          const names = await storedNames(2026);
          expect(read(await load(ana)).players).toEqual(names);
          expect(read(await load(bia)).players).toEqual(names);
          expect(events().filter((e) => e.includes("started"))).toHaveLength(1);
        },
      );

      it("saves both years when two friends start different ones at once", async () => {
        const [ana, bia] = await enterAll();
        const held = holdSaves();
        const answers = [confirm(ana, 2026), confirm(bia, 2025)];
        await vi.waitFor(() => expect(held).toHaveLength(2));
        await Promise.all(held.map((h) => h.release()));
        expect(await Promise.all(answers)).toEqual([DONE, DONE]);
        expect(await stored()).toEqual({ seasons: 2, players: 8 });
        const shown = read(await load(bia));
        expect(shown.order).toEqual([2026]);
        expect(shown.players).toEqual(await storedNames(2026));
      });

      it("changes nothing and shows no error on a stale page", async () => {
        const [ana, bia] = await enterAll();
        await confirm(ana, 2026);
        const before = await seasons();
        logged.length = 0;
        expect(await confirm(bia, 2026)).toEqual(DONE);
        expect(await seasons()).toEqual(before);
        expect(events()).toEqual([]);
        expect(read(await load(bia)).order).toEqual([2026]);
      });

      it("refuses someone not signed in, and then shows the sign-in page", async () => {
        await enterAll();
        vi.mocked(revalidatePath).mockClear();
        expect(await confirm(new Map(), 2026)).toEqual(DONE);
        expect(await stored()).toEqual({ seasons: 0, players: 0 });
        expect(revalidatePath).toHaveBeenCalledWith("/");
        expect(await visit()).toContain("Entrar com o Google");
      });

      it("refuses a friend removed from the list before confirming", async () => {
        const [ana] = await enterAll();
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(ANA, "eva@example.com"));
        expect(await confirm(ana, 2026)).toEqual(DONE);
        expect(await stored()).toEqual({ seasons: 0, players: 0 });
        expect(await load(ana)).toContain("Entrar com o Google");
      });

      it("refuses a start while a friend is missing", async () => {
        await enter("Bia");
        await enter("Caio");
        const ana = await enter("Ana");
        expect(await confirm(ana, 2026)).toEqual(FAILED);
        expect(await stored()).toEqual({ seasons: 0, players: 0 });
        expect(events()).toHaveLength(1);
        expect(events()[0]).toContain('"reason":"friend_missing"');
      });

      it.each([2000, 2024, 2027, 2100])(
        "refuses the year %i, which is not offered",
        async (year) => {
          const [ana] = await enterAll();
          expect(await confirm(ana, year)).toEqual(FAILED);
          expect(await stored()).toEqual({ seasons: 0, players: 0 });
          expect(events()[0]).toContain('"reason":"year_not_offered"');
        },
      );

      it("refuses the other year once the suggested one is started", async () => {
        const [ana] = await enterAll();
        await confirm(ana, 2026);
        expect(await confirm(ana, 2025)).toEqual(FAILED);
        expect(await stored()).toEqual({ seasons: 1, players: 4 });
      });

      it("refuses a year that stopped being offered while the question was open", async () => {
        vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
        const [ana] = await enterAll();
        expect(read(await load(ana)).radios).toContain(2026);
        vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
        expect(await confirm(ana, 2026)).toEqual(FAILED);
        expect(await stored()).toEqual({ seasons: 0, players: 0 });
      });

      it.each<[string, (string | Blob)[]]>([
        ["missing", []],
        ["repeated", ["2026", "2026"]],
        ["given twice, differently", ["2026", "2025"]],
        ["empty", [""]],
        ["a word", ["next"]],
        ["of two digits", ["26"]],
        ["padded with a zero", ["02026"]],
        ["padded with spaces", [" 2026 "]],
        ["a fraction", ["2026.0"]],
        ["in exponent form", ["2e3"]],
        ["a file", [new Blob(["2026"])]],
      ])("refuses a year that is %s", async (_, values) => {
        const [ana] = await enterAll();
        useBrowser(ana);
        expect(await startDraftAction(form(...values))).toEqual(FAILED);
        expect(await stored()).toEqual({ seasons: 0, players: 0 });
        expect(events()[0]).toContain('"reason":"bad_year"');
      });

      it.each([null, undefined, "2026", { year: "2026" }])(
        "refuses a call that sends %j instead of a form",
        async (sent) => {
          const [ana] = await enterAll();
          useBrowser(ana);
          expect(await startDraftAction(sent as never)).toEqual(FAILED);
          expect(await stored()).toEqual({ seasons: 0, players: 0 });
        },
      );

      describe("when the database fails", () => {
        const sql = (text: string) => getDb().$executeRawUnsafe(text);
        afterEach(async () => {
          await sql("DROP TRIGGER IF EXISTS halfway ON season_players");
          await sql("DROP FUNCTION IF EXISTS halfway()");
        });

        it("leaves neither season nor player when saving fails halfway", async () => {
          const [ana] = await enterAll();
          await sql(`CREATE FUNCTION halfway() RETURNS trigger LANGUAGE plpgsql
          AS $$ BEGIN
            IF NEW.position = 3 THEN RAISE EXCEPTION 'halfway'; END IF;
            RETURN NEW;
          END $$`);
          await sql(`CREATE TRIGGER halfway BEFORE INSERT ON season_players
          FOR EACH ROW EXECUTE FUNCTION halfway()`);
          expect(await confirm(ana, 2026)).toEqual(FAILED);
          expect(await stored()).toEqual({ seasons: 0, players: 0 });
          expect(events()[0]).toContain('"event":"draft_start_failed"');
          expect(events()[0]).toContain('"year":2026');
        });

        it("shows the saved draft on a retry after a lost answer, drawing no other", async () => {
          const [ana] = await enterAll();
          vi.mocked(createSeason).mockImplementationOnce(async (season) => {
            await save(season);
            throw new Error("connection lost");
          });
          expect(await confirm(ana, 2026)).toEqual(FAILED);
          const before = await seasons();
          expect(await confirm(ana, 2026)).toEqual(DONE);
          expect(await seasons()).toEqual(before);
          expect(read(await load(ana)).players).toEqual(
            await storedNames(2026),
          );
        });
      });
    });
  },
);
