// Criterion 2 of docs/features/extra-round.md: the order and the turns of the
// extra rounds, and what the database refuses of them. The real sign-in, check,
// actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { addPicks } from "@/testing/captain.harness";
import {
  addDraft,
  draftOf2027,
  pick,
  pickLogs,
  storedPicks,
  type Friends,
} from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const refused = (problem: string) => ({ problem });
const NOW = new Date("2027-02-05T15:00:00Z");

/** A draft of 2027 with its 20 picks and round 6. */
async function roundSix() {
  const world = await draftOf2027();
  await addPicks(2027);
  await openExtraRound(6, 1);
  return world;
}

const extraPicks = async (year = 2027) =>
  (await storedPicks(year)).filter((each) => each.number > 20);

const roundOfPick = async (year: number, number: number) =>
  (
    await getDb().pick.findFirstOrThrow({
      where: { number, season: { year } },
      include: { extraRound: { include: { season: true } } },
    })
  ).extraRound;

describe.skipIf(!testDatabaseUrl)("extra-round turns", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOW);
  });

  const inTurn = async (
    friends: Friends,
    draft: Parameters<typeof pick>[1],
    turns: [string, number][],
  ) => {
    for (const [friend, turn] of turns) {
      const answer = await pick(friends[friend], draft, turn, `Extra ${turn}`);
      expect(answer, `turn ${turn} by ${friend}`).toStrictEqual(SAVED);
    }
  };

  describe("extra-round criterion 2: order and turns", () => {
    it("lets Bia, Duda, Ana and Caio pick 21 to 24, then Caio pick 25", async () => {
      const { friends, draft } = await roundSix();
      await inTurn(friends, draft, [
        ["Bia", 21],
        ["Duda", 22],
        ["Ana", 23],
        ["Caio", 24],
      ]);
      await openExtraRound(7, 3);
      await inTurn(friends, draft, [["Caio", 25]]);
      expect((await extraPicks()).map((each) => each.by)).toEqual([
        "Bia",
        "Duda",
        "Ana",
        "Caio",
        "Caio",
      ]);
      expect((await roundOfPick(2027, 24))!.number).toBe(6);
      expect((await roundOfPick(2027, 25))!.number).toBe(7);
    });

    it.each(["Caio", "Ana", "Duda"])(
      "refuses turn 21 by %s, who is not on turn",
      async (friend) => {
        const { friends, draft } = await roundSix();
        const answer = await pick(friends[friend], draft, 21, "Gal Costa");
        expect(answer).toStrictEqual(refused("failed"));
        expect(await extraPicks()).toEqual([]);
        expect(pickLogs().at(-1)).toMatchObject({ reason: "not_on_turn" });
      },
    );

    it("refuses a name already picked in the first rounds", async () => {
      const { friends, draft } = await roundSix();
      const answer = await pick(friends.Bia, draft, 21, "ZICO");
      expect(answer).toStrictEqual(refused("name_taken"));
      expect(await extraPicks()).toEqual([]);
    });

    it("refuses a turn of a round that was not opened", async () => {
      const { friends, draft } = await draftOf2027();
      await addPicks(2027);
      const logged = pickLogs().length;
      const answer = await pick(friends.Bia, draft, 21, "Gal Costa");
      expect(answer).toStrictEqual(refused("round_closed"));
      expect(pickLogs()).toHaveLength(logged);
      expect(await getDb().pick.count()).toBe(20);
    });

    it("saves one of two picks of turn 21 that cross", async () => {
      const { friends, draft } = await roundSix();
      // One browser after the other: the cookies are read as each call starts.
      const one = pick(friends.Bia, draft, 21, "Gal Costa");
      const other = pick(friends.Bia, draft, 21, "Nara Leão");
      const answers = (await Promise.all([one, other])).map((a) => a.problem);
      expect(answers.sort()).toEqual([null, "turn_over"].sort());
      expect(await extraPicks()).toHaveLength(1);
    });

    it("ties a pick to the round of its own season, not another year's", async () => {
      const { friends, draft } = await roundSix();
      await addDraft(2028);
      await addPicks(2028);
      await openExtraRound(6, 1, 2028);
      expect(await pick(friends.Bia, draft, 21, "Gal Costa")).toStrictEqual(
        SAVED,
      );
      expect((await roundOfPick(2027, 21))!.season.year).toBe(2027);
      expect(await extraPicks(2028)).toEqual([]);
    });

    it("finds no round for a year when only another year has it", async () => {
      const { friends, draft } = await draftOf2027();
      await addPicks(2027);
      await addDraft(2028);
      await addPicks(2028);
      await openExtraRound(6, 1, 2028);
      expect(await pick(friends.Bia, draft, 21, "Gal Costa")).toStrictEqual(
        refused("round_closed"),
      );
      expect(await extraPicks()).toEqual([]);
    });
  });

  describe("extra-round criterion 2: the database's own refusals", () => {
    /** A pick written straight, by the first player of 2027. */
    async function write(number: number, extraRoundId: string | null) {
      const player = await getDb().seasonPlayer.findFirstOrThrow({
        where: { season: { year: 2027 }, position: 1 },
      });
      return getDb().pick.create({
        data: {
          seasonId: player.seasonId,
          seasonPlayerId: player.id,
          extraRoundId,
          number,
          name: `Direto ${number}`,
          normalizedName: `direto ${number}`,
        },
      });
    }

    const roundId = async () =>
      (await getDb().extraRound.findFirstOrThrow()).id;

    it("refuses turn 65", async () => {
      await roundSix();
      await expect(write(65, await roundId())).rejects.toThrow(
        /picks_number_range/,
      );
    });

    it("refuses turn 21 without its round", async () => {
      await roundSix();
      await expect(write(21, null)).rejects.toThrow(
        /picks_round_of_extra_turn/,
      );
    });

    it("refuses a round on a turn of the first five", async () => {
      await draftOf2027();
      await addPicks(2027, 19);
      await openExtraRound(6, 1);
      await expect(write(20, await roundId())).rejects.toThrow(
        /picks_round_of_extra_turn/,
      );
    });

    it.each([5, 17])("refuses round number %i", async (number) => {
      await draftOf2027();
      await expect(openExtraRound(number, 1)).rejects.toThrow(
        /extra_rounds_number_range/,
      );
    });

    it.each([0, 12])("refuses dry month %i", async (month) => {
      await draftOf2027();
      await expect(openExtraRound(6, month)).rejects.toThrow(
        /extra_rounds_dry_month_range/,
      );
    });

    it.each([
      ["number", 6, 2],
      ["month", 7, 1],
    ])("refuses a second round for a %s", async (_, number, month) => {
      await roundSix();
      await expect(openExtraRound(number, month)).rejects.toThrow(/Unique/);
      expect(await getDb().extraRound.count()).toBe(1);
    });

    it("refuses to delete a round that has a pick, and keeps both", async () => {
      await roundSix();
      await addExtraPick(21, "Gal Costa", NOW);
      await expect(
        getDb().extraRound.delete({ where: { id: await roundId() } }),
      ).rejects.toThrow(/picks_extra_round_id_fkey|constraint/);
      expect(await getDb().pick.count()).toBe(21);
      expect(await getDb().extraRound.count()).toBe(1);
    });

    it("refuses to delete who opened a round", async () => {
      await roundSix();
      // A user in no draft, so that only the round holds the record.
      const eva = await getDb().user.create({
        data: { email: "eva@example.com", name: "Eva", signedInAt: NOW },
      });
      await getDb().extraRound.updateMany({
        data: { openedByUserId: eva.id },
      });
      await expect(
        getDb().user.delete({ where: { id: eva.id } }),
      ).rejects.toThrow(/extra_rounds_opened_by_user_id_fkey|constraint/);
    });

    it("leaves no round once the season's picks and the season are deleted", async () => {
      await roundSix();
      await addExtraPick(21, "Gal Costa", NOW);
      await getDb().pick.deleteMany();
      await getDb().season.deleteMany();
      expect(await getDb().extraRound.count()).toBe(0);
    });
  });
});
