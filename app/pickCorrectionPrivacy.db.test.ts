// Criterion 6 of docs/features/pick-correction.md: what reaches the browser and
// the log. The real sign-in, check, page, actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftPage, openBoard } from "@/testing/draftBoard.harness";
import { NAMES, enter } from "@/testing/draftPage.harness";
import { pickLogs } from "@/testing/draftPick.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import {
  correct,
  correctionLogs,
  draftWith,
  idOf,
} from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Their normalized forms, "zelia duncan" and "joao bosco", differ from them.
const FIRST = "Zélia Duncan";
const SECOND = "João Bosco";
const CORRECTED = "Zélia Cristina";

describe.skipIf(!testDatabaseUrl)("pick-correction criterion 6", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  });

  async function recordIds(): Promise<string[]> {
    const db = getDb();
    const rows = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.seasonPlayer.findMany()),
      ...(await db.pick.findMany()),
    ];
    return rows.map((row) => row.id);
  }

  it("sends for the board with its buttons no email, record id or normalized name", async () => {
    const { friends } = await draftWith([FIRST, SECOND]);
    const ids = await recordIds();
    expect(ids).toHaveLength(11);
    for (const browser of [friends.Caio, friends.Duda]) {
      const tree = await draftPage(browser, "2027");
      const sent = (await openBoard(browser, "2027")) + JSON.stringify(tree);
      expect(sent).toContain(`"picks":["${FIRST}","${SECOND}"]`);
      expect(sent).toContain('"ownPosition":');
      for (const secret of ["@", "normalized", "zelia duncan", ...ids]) {
        expect(sent).not.toContain(secret);
      }
    }
  });

  it("answers every correction with `problem` alone", async () => {
    const { friends, draft } = await draftWith([FIRST, SECOND]);
    const { Caio, Ana } = friends;
    const noYear = { ...draft, year: 2030 };
    const answers: unknown[] = [
      await correct(Caio, draft, 1, FIRST, CORRECTED),
      await correct(Caio, draft, 1, FIRST, CORRECTED),
      await correct(Caio, draft, 1, FIRST, "Gal"),
      await correct(Caio, draft, 1, CORRECTED, SECOND),
      await correct(Caio, noYear, 1, CORRECTED, "Gal"),
      await correct(Ana, draft, 1, CORRECTED, "Gal"),
      await correct(new Map(), draft, 1, CORRECTED, "Gal"),
    ];
    expect(answers).toStrictEqual([
      { problem: null },
      { problem: null },
      { problem: "changed" },
      { problem: "name_taken" },
      { problem: "undone" },
      { problem: "failed" },
      { problem: null },
    ]);
  });

  it("logs a saved correction with the friend's id, the season's id, the year and the number only", async () => {
    const { friends, draft } = await draftWith([FIRST]);
    await correct(friends.Caio, draft, 1, FIRST, CORRECTED);
    const [season] = await getDb().season.findMany();
    expect(correctionLogs()).toStrictEqual([
      {
        level: "info",
        event: "draft_correction_saved",
        userId: await idOf("Caio"),
        seasonId: season.id,
        year: 2027,
        number: 1,
      },
    ]);
    // A correction is not logged as a pick.
    expect(pickLogs()).toHaveLength(1);
  });

  it("logs no old name, new name, friend's name or text sent, whatever the answer", async () => {
    const { friends, draft } = await draftWith([FIRST, SECOND]);
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(FRIENDS[1], "eva@example.com"));
    const eva = await enter("Eva", { email: "eva@example.com" });
    const { Caio, Ana } = friends;
    await correct(Caio, draft, 1, FIRST, CORRECTED);
    await correct(Caio, draft, 1, "segredo@example.com", "Gal Costa");
    await correct(Caio, draft, 1, CORRECTED, SECOND);
    await correct(Caio, draft, 1, CORRECTED, `${SECOND} ${"x".repeat(90)}`);
    await correct(Ana, draft, 1, CORRECTED, "Gal Costa");
    await correct(eva, draft, 1, CORRECTED, "Gal Costa");
    expect(correctionLogs().map((l) => l.reason ?? l.event)).toEqual([
      "draft_correction_saved",
      "bad_request",
      "not_own_pick",
      "not_a_player",
    ]);
    const all = logged.join("\n");
    const texts = ["segredo", "xxxx", "Gal Costa", "Cristina", "Duncan"];
    const normalized = ["zelia", "joao", "bosco", "Bosco"];
    for (const text of [...texts, ...normalized, ...NAMES, "Eva"]) {
      // `logged` holds every console line, ids and events included.
      expect(all).not.toMatch(new RegExp(`\\b${text}\\b`));
    }
  });
});
