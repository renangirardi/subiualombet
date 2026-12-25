// Criteria 4 and 5 of docs/features/draft-picks.md: requests that cross each
// other, and the undo after a pick. A trigger holds the first request's
// transaction open until the second is seen waiting, so that the order of the
// two is the database's and not the clock's.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { stored } from "@/testing/draft.harness";
import { load, read } from "@/testing/draftPage.harness";
import {
  addDraft,
  draftOf2027,
  pick,
  pickLogs,
  picks,
  storedPicks,
} from "@/testing/draftPick.harness";
import {
  draftLogs,
  shownDraft,
  undo,
  undoButtons,
} from "@/testing/draftUndo.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const PICKED = { problem: "picked" };
const LOCK = 4207;

const sql = (text: string) => getDb().$executeRawUnsafe(text);

/** How many sessions of this database wait for a lock. */
async function waiting(): Promise<number> {
  const rows = await getDb().$queryRaw<unknown[]>`
    SELECT 1 FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return rows.length;
}

const seenWaiting = (count: number) =>
  expect.poll(waiting, { timeout: 4000 }).toBe(count);

/** Makes this statement wait, inside its own transaction, while we hold LOCK. */
async function holdEach(moment: "BEFORE" | "AFTER", event: string) {
  await sql(`CREATE FUNCTION held() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock_shared(${LOCK});
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END $$`);
  await sql(`CREATE TRIGGER held ${moment} ${event}
    FOR EACH ROW EXECUTE FUNCTION held()`);
}

/**
 * Starts `first`, waits until it is held, starts `second`, waits until it
 * waits too, and only then lets both go.
 */
async function inOrder<A, B>(
  first: () => Promise<A>,
  second: () => Promise<B>,
): Promise<[A, B]> {
  const started = await getDb().$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${LOCK})`);
      const one = first();
      await seenWaiting(1);
      const two = second();
      await seenWaiting(2);
      return { one, two };
    },
    { timeout: 10_000 },
  );
  return Promise.all([started.one, started.two]);
}

describe.skipIf(!testDatabaseUrl)("draft-picks: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(revalidatePath).mockClear();
  });
  afterEach(async () => {
    await sql("DROP TRIGGER IF EXISTS held ON picks");
    await sql("DROP TRIGGER IF EXISTS held ON seasons");
    await sql("DROP FUNCTION IF EXISTS held()");
  });

  describe("criterion 4: one name per turn", () => {
    /** Turns 1 to 3 saved: turn 4 is Bia's, and so is turn 5. */
    async function biaOnTurnFour() {
      const world = await draftOf2027();
      await picks(world.friends, world.draft, ["Elis", "Cartola", "Pelé"]);
      await holdEach("BEFORE", "INSERT ON picks");
      return world;
    }

    /** Both have passed every check before either is saved. */
    async function twice(one: string, two: string) {
      const { friends, draft } = await biaOnTurnFour();
      const answers = await inOrder(
        () => pick(friends.Bia, draft, 4, one),
        () => pick(friends.Bia, draft, 4, two),
      );
      await sql("DROP TRIGGER held ON picks");
      return { friends, draft, answers };
    }

    it("saves one pick and answers both null when Bia sends turn 4 twice at once with one name", async () => {
      const { friends, draft, answers } = await twice("Gal", "Gal");
      expect(answers).toStrictEqual([SAVED, SAVED]);
      expect(await storedPicks()).toHaveLength(4);
      expect(pickLogs().filter((l) => l.number === 4)).toHaveLength(1);
      expect(pickLogs().filter((l) => l.level !== "info")).toEqual([]);
      // Turn 5 stays open.
      expect(await pick(friends.Bia, draft, 5, "Nara")).toStrictEqual(SAVED);
    });

    it("saves one pick and answers turn_over to the other when the two names differ", async () => {
      const { friends, draft, answers } = await twice("Gal", "Nara");
      expect(answers.map((each) => each.problem).sort()).toEqual([
        null,
        "turn_over",
      ]);
      const saved = await storedPicks();
      expect(saved).toHaveLength(4);
      const winner = answers[0].problem === null ? "Gal" : "Nara";
      expect(saved[3]).toEqual({ number: 4, name: winner, by: "Bia" });
      expect(await pick(friends.Bia, draft, 5, "Rita")).toStrictEqual(SAVED);
    });
  });

  describe("criterion 5: the first pick ends the undo", () => {
    it("offers the undo to all four with no pick, and to nobody with one, keeping order and link", async () => {
      const { friends, draft } = await draftOf2027();
      for (const browser of Object.values(friends)) {
        expect(undoButtons(await load(browser))).toEqual([2027]);
      }
      await picks(friends, draft, ["Pelé"]);
      for (const browser of Object.values(friends)) {
        const html = await load(browser);
        expect(undoButtons(html)).toEqual([]);
        expect(html).not.toContain("Desfazer");
        expect(html).not.toContain('role="alert"');
        expect(read(html).order).toEqual([2027]);
        expect(read(html).players).toEqual(["Caio", "Ana", "Duda", "Bia"]);
        expect(html).toContain('href="/seasons/2027/draft"');
      }
    });

    it("answers picked to an undo from an older page, deleting nothing", async () => {
      const { friends, draft } = await draftOf2027();
      const old = await shownDraft(friends.Ana);
      await picks(friends, draft, ["Pelé"]);
      vi.mocked(revalidatePath).mockClear();
      expect(await undo(friends.Ana, old)).toStrictEqual(PICKED);
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await storedPicks()).toHaveLength(1);
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(
        draftLogs().filter((l) => String(l.event).startsWith("draft_undo")),
      ).toStrictEqual([
        {
          level: "warn",
          event: "draft_undo_refused",
          userId: expect.any(String),
          reason: "has_picks",
        },
      ]);
    });

    it("answers replaced, not picked, when the newer draft has the pick", async () => {
      const { friends } = await draftOf2027();
      const old = await shownDraft(friends.Ana);
      await undo(friends.Ana, old);
      vi.setSystemTime(Date.now() + 60_000);
      await picks(friends, await addDraft(2027), ["Pelé"]);
      expect(await undo(friends.Ana, old)).toStrictEqual({
        problem: "replaced",
      });
    });

    it("race, the pick first: the pick is saved with null and the undo answers picked", async () => {
      const { friends, draft } = await draftOf2027();
      const shown = await shownDraft(friends.Ana);
      await holdEach("AFTER", "INSERT ON picks");
      const answers = await inOrder(
        () => pick(friends.Caio, draft, 1, "Pelé"),
        () => undo(friends.Caio, shown),
      );
      expect(answers).toStrictEqual([SAVED, PICKED]);
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await storedPicks()).toStrictEqual([
        { number: 1, name: "Pelé", by: "Caio" },
      ]);
      const events = draftLogs().map((line) => line.event);
      expect(events.sort()).toEqual(["draft_pick_saved", "draft_undo_refused"]);
    });

    it("race, the undo first: nothing is left, the pick answers undone and the undo null", async () => {
      const { friends, draft } = await draftOf2027();
      const shown = await shownDraft(friends.Ana);
      await holdEach("AFTER", "DELETE ON seasons");
      const answers = await inOrder(
        () => undo(friends.Caio, shown),
        () => pick(friends.Caio, draft, 1, "Pelé"),
      );
      expect(answers).toStrictEqual([SAVED, { problem: "undone" }]);
      expect(await stored()).toEqual({ seasons: 0, players: 0 });
      expect(await storedPicks()).toEqual([]);
      expect(draftLogs().map((line) => line.event)).toEqual(["draft_undone"]);
    });
  });
});
