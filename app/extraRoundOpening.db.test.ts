// Criterion 3 of docs/features/extra-round-opening.md, on the server:
// opening a round, what it leaves alone, every refusal and the logs. The real
// sign-in, check, page, actions and database.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelRoundAction, openRoundAction } from "@/app/extraRoundActions";
import { getDb } from "@/lib/db/getDb";
import { addPicks, setCaptain } from "@/testing/captain.harness";
import { addDeath, recordDeath, storedDeaths } from "@/testing/death.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import { addDraft, formOf, readTurns } from "@/testing/draftPick.harness";
import { useBrowser as switchTo } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  FEBRUARY_10,
  askCancelling,
  askOpening,
  dryWorld,
  fullWorld,
  openForm,
  openedAtOf,
  otherTables,
  roundLogs,
  roundMonths,
  savedTwentiethAt,
  saoPaulo,
  storedRounds,
  yearPage,
  TWENTIETH,
} from "@/testing/roundOpening.harness";
import { readScoreboard } from "@/testing/scoreboard.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const DONE = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };
const OPENED =
  "Ana abriu a rodada 6, porque janeiro não teve pontos. Ninguém escolheu ainda.";
const PAGES = [["/seasons/2027"], ["/seasons/2027/draft"]];

const sql = (text: string) => getDb().$executeRawUnsafe(text);

describe.skipIf(!testDatabaseUrl)("extra-round-opening: opening", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(FEBRUARY_10);
    vi.mocked(revalidatePath).mockClear();
  });

  describe("extra-round-opening criterion 3: opening", () => {
    it("adds round 6 for January by Ana and changes no row of any other table", async () => {
      const { friends, draft } = await fullWorld();
      const before = await otherTables();
      for (const table of [
        "users",
        "seasons",
        "season_players",
        "picks",
        "deaths",
        "unlisted_deaths",
        "famous_names",
      ]) {
        expect(before[table]?.length, table).toBeGreaterThan(0);
      }
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(DONE);
      expect(await storedRounds()).toStrictEqual([
        {
          number: 6,
          month: 1,
          by: "Ana",
          openedAt: new Date().toISOString(),
        },
      ]);
      expect(await otherTables()).toStrictEqual(before);
    });

    it("shows Caio who opened it, with the link and the cancel button, and gives Bia turn 21", async () => {
      const { friends, draft } = await dryWorld();
      await askOpening(friends.Ana, draft, 1);
      const page = await yearPage(friends.Caio);
      expect(page.says).toEqual([
        "Rodada extra",
        OPENED,
        "Ir para a rodada 6",
        "Cancelar a rodada 6",
      ]);
      expect(page.html).toContain('href="/seasons/2027/draft"');
      expect(
        readTurns(await openBoard(friends.Bia, "2027")).turnLine,
      ).toContain("É a sua vez!");
    });

    it("calls a friend with no name Amigo sem nome", async () => {
      const { friends, draft } = await dryWorld();
      await askOpening(friends.Ana, draft, 1);
      await getDb().user.update({
        where: { email: "ana@example.com" },
        data: { name: "" },
      });
      expect((await yearPage(friends.Caio)).says![1]).toBe(
        OPENED.replace("Ana", "Amigo sem nome"),
      );
    });

    it.each(["Ana", "Duda"])(
      "answers null and adds nothing to the same request again by %s",
      async (friend) => {
        const { friends, draft } = await dryWorld();
        await askOpening(friends.Ana, draft, 1);
        const first = await storedRounds();
        expect(await askOpening(friends[friend], draft, 1)).toStrictEqual(DONE);
        expect(await storedRounds()).toStrictEqual(first);
      },
    );

    it("answers had_points to a confirmation sent after a death of 31 January, with no row", async () => {
      const { friends, draft } = await dryWorld();
      await recordDeath(friends.Bia, draft, 4, "2027-01-31");
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual({
        problem: "had_points",
      });
      expect(await storedRounds()).toStrictEqual([]);
    });

    it("keeps round 6 and Bia's turn when that death is recorded afterwards, and gives its point", async () => {
      const { friends, draft } = await dryWorld();
      for (const turn of [1, 2, 3, 4]) await setCaptain(turn);
      await askOpening(friends.Ana, draft, 1);
      expect(
        await recordDeath(friends.Bia, draft, 5, "2027-01-31"),
      ).toStrictEqual(DONE);
      expect((await storedDeaths()).map((each) => each.number)).toEqual([5]);
      expect(await roundMonths()).toEqual([[6, 1]]);
      const board = readScoreboard((await yearPage(friends.Bia)).html);
      expect(board!.friends[0]).toBe("Bia 1º lugar 1 ponto");
      expect(
        readTurns(await openBoard(friends.Bia, "2027")).turnLine,
      ).toContain("É a sua vez!");
    });

    it("fails with 19 picks", async () => {
      const { friends, draft } = await dryWorld({ picks: 19 });
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(FAILED);
      expect(await storedRounds()).toStrictEqual([]);
      expect(roundLogs().at(-1)).toMatchObject({ reason: "not_over" });
    });

    it.each([
      [0, "bad_request"],
      [2, "not_over"],
      [12, "bad_request"],
      [13, "bad_request"],
    ])("fails month %i and logs why", async (month, reason) => {
      const { friends, draft } = await dryWorld();
      expect(await askOpening(friends.Ana, draft, month)).toStrictEqual(FAILED);
      expect(await storedRounds()).toStrictEqual([]);
      expect(roundLogs()).toMatchObject([
        {
          level: "warn",
          event: "extra_round_refused",
          action: "open",
          reason,
        },
      ]);
    });

    it("numbers a round after the last one", async () => {
      const now = saoPaulo("2027-03-10T12:00");
      const { friends, draft } = await dryWorld({ now });
      await askOpening(friends.Ana, draft, 2);
      vi.setSystemTime(saoPaulo("2027-04-01T00:00"));
      await askOpening(friends.Ana, draft, 3);
      expect(await roundMonths()).toEqual([
        [6, 2],
        [7, 3],
      ]);
    });

    it("is done from a draft of this year only, not another year's rounds or deaths", async () => {
      const { friends, draft } = await dryWorld();
      await addDraft(2028);
      await addPicks(2028);
      await savedTwentiethAt(TWENTIETH, 2028);
      await addDeath(4, "2027-01-31", "Ana", 2028);
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(DONE);
      expect(await getDb().extraRound.count()).toBe(1);
      expect(await storedRounds(2028)).toStrictEqual([]);
    });

    it.each([
      ["another draft of the year", "2026-01-01T00:00:00.000Z", 2027],
      ["a year without a draft", null, 2029],
    ])("answers undone for %s", async (_, startedAt, year) => {
      const { friends, draft } = await dryWorld();
      const asked = { year, startedAt: startedAt ?? draft.startedAt };
      expect(await askOpening(friends.Ana, asked, 1)).toStrictEqual(UNDONE);
      expect(
        await askCancelling(friends.Ana, asked, 6, asked.startedAt),
      ).toStrictEqual(UNDONE);
      expect(await storedRounds()).toStrictEqual([]);
    });

    it("logs an opening and a cancellation with who, which round and which month", async () => {
      const { friends, draft } = await dryWorld();
      await askOpening(friends.Ana, draft, 1);
      await askCancelling(friends.Bia, draft, 6, await openedAtOf(6));
      const season = await getDb().season.findFirstOrThrow();
      const id = async (email: string) =>
        (await getDb().user.findUniqueOrThrow({ where: { email } })).id;
      const round = { seasonId: season.id, year: 2027, number: 6, month: 1 };
      expect(roundLogs()).toMatchObject([
        {
          level: "info",
          event: "extra_round_opened",
          userId: await id("ana@example.com"),
          ...round,
        },
        {
          level: "info",
          event: "extra_round_cancelled",
          userId: await id("bia@example.com"),
          ...round,
        },
      ]);
    });

    it("refreshes both pages of the year after an answer, and neither after failed", async () => {
      const { friends, draft } = await dryWorld();
      await askOpening(friends.Ana, draft, 2);
      expect(revalidatePath).not.toHaveBeenCalled();
      await askOpening(friends.Ana, draft, 1);
      expect(vi.mocked(revalidatePath).mock.calls).toEqual(PAGES);
    });

    it("writes nothing when signed out, and sends the page to `/`", async () => {
      const { draft } = await dryWorld();
      switchTo(new Map());
      expect(await openRoundAction(openForm(draft, 1))).toStrictEqual(DONE);
      expect(vi.mocked(revalidatePath).mock.calls).toEqual([["/"]]);
      expect(await storedRounds()).toStrictEqual([]);
    });

    const fields = (over: Record<string, string | string[] | Blob>) => {
      const startedAt = "2027-01-01T00:00:00.000Z";
      return formOf({
        year: "2027",
        startedAt,
        month: "1",
        number: "6",
        openedAt: startedAt,
        ...over,
      });
    };

    it.each([
      ["no form", "open", () => "month=1"],
      ["no fields", "open", () => new FormData()],
      ["two months", "open", () => fields({ month: ["1", "2"] })],
      ["a month with a space", "open", () => fields({ month: " 1" })],
      ["a month as a file", "open", () => fields({ month: new Blob(["1"]) })],
      ["a year that is none", "open", () => fields({ year: "20x7" })],
      ["a start that is no moment", "open", () => fields({ startedAt: "x" })],
      ["number 5", "cancel", () => fields({ number: "5" })],
      ["number 17", "cancel", () => fields({ number: "17" })],
      ["number 6.0", "cancel", () => fields({ number: "6.0" })],
      ["no opening moment", "cancel", () => fields({ openedAt: "" })],
    ])("fails a request with %s (%s)", async (_, action, form) => {
      const { friends } = await dryWorld();
      switchTo(friends.Ana);
      const send = action === "open" ? openRoundAction : cancelRoundAction;
      expect(await send(form() as FormData)).toStrictEqual(FAILED);
      expect(roundLogs()).toMatchObject([
        { event: "extra_round_refused", action, reason: "bad_request" },
      ]);
    });

    it("answers failed, logs the error and stores nothing when the database refuses the write", async () => {
      const { friends, draft } = await dryWorld();
      await sql(`CREATE FUNCTION broken() RETURNS trigger LANGUAGE plpgsql
        AS $$ BEGIN RAISE EXCEPTION 'broken'; END $$`);
      await sql(`CREATE TRIGGER broken AFTER INSERT ON extra_rounds
        FOR EACH ROW EXECUTE FUNCTION broken()`);
      expect(await askOpening(friends.Ana, draft, 1)).toStrictEqual(FAILED);
      expect(await storedRounds()).toStrictEqual([]);
      expect(roundLogs()).toMatchObject([
        {
          level: "error",
          event: "extra_round_failed",
          action: "open",
          year: 2027,
        },
      ]);
      expect(revalidatePath).not.toHaveBeenCalled();
    });
    afterEach(async () => {
      await sql("DROP TRIGGER IF EXISTS broken ON extra_rounds");
      await sql("DROP FUNCTION IF EXISTS broken()");
    });
  });
});
