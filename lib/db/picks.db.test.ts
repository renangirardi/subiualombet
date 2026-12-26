// "The record" of docs/features/draft-picks.md: the save, the database's own
// checks and uniqueness, what a pick keeps from deletion, and the setup guide.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addFriends, addSeason, stored } from "@/testing/draft.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "./getDb";
import { saveCorrection, savePick } from "./picks";
import { deleteSeason, findSeasons } from "./seasons";

/** The DELETEs among the statements a developer runs, in the guide's order. */
function guideDeletes(): string[] {
  const guide = readFileSync("docs/setup-guide.md", "utf8");
  return [...guide.matchAll(/DELETE FROM (?:picks|seasons)\b[^;]*;/g)].map(
    ([statement]) => statement,
  );
}

describe.skipIf(!testDatabaseUrl)("draft-picks: stored picks", () => {
  useTestDatabase();

  async function draft(year = 2027) {
    const ids = await addFriends();
    return { ids, season: await addSeason(year, ids) };
  }

  const asked = (createdAt: Date, over = {}) => ({
    year: 2027,
    createdAt,
    position: 1,
    number: 1,
    name: "Pelé",
    normalizedName: "pele",
    ...over,
  });

  const count = () => getDb().pick.count();

  describe("savePick", () => {
    it("saves the pick for the player in that place, and returns the season's id", async () => {
      const { ids, season } = await draft();
      const call = savePick(asked(season.createdAt, { position: 3 }));
      expect(await call).toBe(season.id);
      const [pick] = await getDb().pick.findMany({
        include: { seasonPlayer: true },
      });
      expect(pick).toMatchObject({
        seasonId: season.id,
        number: 1,
        name: "Pelé",
        normalizedName: "pele",
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
      expect(pick.seasonPlayer.userId).toBe(ids[2]);
    });

    it.each([
      ["another moment", { createdAt: new Date("2020-01-01") }],
      ["another year", { year: 2028 }],
      ["a place with no player", { position: 5 }],
    ])("answers null and saves nothing for %s", async (_, over) => {
      const { season } = await draft();
      expect(await savePick(asked(season.createdAt, over))).toBeNull();
      expect(await count()).toBe(0);
    });

    it("is read back with its season in turn order, with no record id", async () => {
      const { season } = await draft();
      for (const number of [2, 1]) {
        await savePick(
          asked(season.createdAt, {
            number,
            name: `N${number}`,
            normalizedName: `n${number}`,
          }),
        );
      }
      const [found] = await findSeasons([2027]);
      expect(found.picks).toStrictEqual([
        { number: 1, name: "N1", normalizedName: "n1" },
        { number: 2, name: "N2", normalizedName: "n2" },
      ]);
    });
  });

  describe("pick-correction: saveCorrection", () => {
    /** "Pelé" in turn 1 and "Gal" in turn 2, each by its place. */
    async function two() {
      const made = await draft();
      const { createdAt } = made.season;
      await savePick(asked(createdAt));
      const second = { position: 2, number: 2 };
      await savePick(
        asked(createdAt, { ...second, name: "Gal", normalizedName: "gal" }),
      );
      return made;
    }

    const correction = (createdAt: Date, over = {}) => ({
      ...asked(createdAt),
      current: "Pelé",
      name: "Edson",
      normalizedName: "edson",
      ...over,
    });

    const names = async () =>
      (await getDb().pick.findMany({ orderBy: { number: "asc" } })).map(
        (pick) => [pick.name, pick.normalizedName],
      );

    const UNCHANGED = [
      ["Pelé", "pele"],
      ["Gal", "gal"],
    ];

    it("changes that pick's name and returns the season's id", async () => {
      const { season } = await two();
      const saved = await saveCorrection(correction(season.createdAt));
      expect(saved).toBe(season.id);
      expect(await names()).toEqual([["Edson", "edson"], UNCHANGED[1]]);
    });

    it.each([
      ["another draft of the year", { createdAt: new Date("2020-01-01") }],
      ["another year", { year: 2028 }],
      ["a place with no player", { position: 5 }],
      ["a place that does not own the turn", { position: 2 }],
      ["a turn with no pick", { number: 8 }],
      ["a name the pick no longer has", { current: "Pele" }],
    ])("answers null and changes nothing for %s", async (_, over) => {
      const { season } = await two();
      const call = saveCorrection(correction(season.createdAt, over));
      expect(await call).toBeNull();
      expect(await names()).toEqual(UNCHANGED);
    });

    it("throws for a name another pick of the draft has, changing nothing", async () => {
      const { season } = await two();
      const taken = { name: "GAL", normalizedName: "gal" };
      await expect(
        saveCorrection(correction(season.createdAt, taken)),
      ).rejects.toMatchObject({ code: "P2002" });
      expect(await names()).toEqual(UNCHANGED);
    });
  });

  describe("the database's own rules", () => {
    it.each([1, 20])("stores turn %i", async (number) => {
      const { season } = await draft();
      await savePick(asked(season.createdAt, { number }));
      expect(await count()).toBe(1);
    });

    it.each([0, 21])("refuses turn %i", async (number) => {
      const { season } = await draft();
      await expect(
        savePick(asked(season.createdAt, { number })),
      ).rejects.toThrow(/picks_number_range/);
      expect(await count()).toBe(0);
    });

    it.each(["a", "a".repeat(80), "😀".repeat(80)])(
      "stores a name of 1 to 80 code points: %s",
      async (name) => {
        const { season } = await draft();
        await savePick(asked(season.createdAt, { name }));
        expect(await count()).toBe(1);
      },
    );

    it.each(["", "a".repeat(81)])("refuses the name %j", async (name) => {
      const { season } = await draft();
      await expect(savePick(asked(season.createdAt, { name }))).rejects.toThrow(
        /picks_name_length/,
      );
      expect(await count()).toBe(0);
    });

    it.each([
      ["a second pick of a turn", { name: "Elis", normalizedName: "elis" }],
      ["a name used twice", { number: 2, position: 2 }],
    ])("refuses %s in a draft", async (_, over) => {
      const { season } = await draft();
      await savePick(asked(season.createdAt));
      await expect(
        savePick(asked(season.createdAt, over)),
      ).rejects.toMatchObject({ code: "P2002" });
      expect(await count()).toBe(1);
    });

    it("stores the same turn and name in another year's draft", async () => {
      const { ids, season } = await draft();
      const other = await addSeason(2028, ids);
      await savePick(asked(season.createdAt));
      await savePick(asked(other.createdAt, { year: 2028 }));
      expect(await count()).toBe(2);
    });
  });

  describe("a pick keeps its season and player", () => {
    async function picked() {
      const made = await draft();
      await savePick(asked(made.season.createdAt));
      return made;
    }

    async function expectKept() {
      expect(await stored()).toEqual({ seasons: 1, players: 4 });
      expect(await count()).toBe(1);
    }

    it("refuses to delete the season, by the app's own deletion too", async () => {
      const { season } = await picked();
      await expect(
        getDb().season.delete({ where: { id: season.id } }),
      ).rejects.toThrow();
      await expect(deleteSeason(2027, season.createdAt)).rejects.toThrow();
      await expectKept();
    });

    it("refuses to delete the player who picked, and lets another go", async () => {
      await picked();
      const players = getDb().seasonPlayer;
      await expect(
        players.deleteMany({ where: { position: 1 } }),
      ).rejects.toThrow();
      await expectKept();
      await players.deleteMany({ where: { position: 4 } });
      expect(await stored()).toEqual({ seasons: 1, players: 3 });
    });
  });

  describe("criterion 5: the setup guide's two DELETE statements", () => {
    it("are the picks' first, then the season's", () => {
      expect(guideDeletes().map((each) => each.split(/\s+/)[2])).toEqual([
        "picks",
        "seasons",
      ]);
    });

    it.each([
      ["delete a made-up friend's draft with picks", "ana@example.com", 0],
      ["spare one that a real address started", "ana@gmail.com", 1],
    ])("%s", async (_, email, left) => {
      const { ids, season } = await draft();
      await savePick(asked(season.createdAt));
      // Another year, which the statements do not name.
      const other = await addSeason(2028, ids);
      await savePick(asked(other.createdAt, { year: 2028 }));
      await getDb().user.update({ where: { id: ids[0] }, data: { email } });

      for (const statement of guideDeletes()) {
        await getDb().$executeRawUnsafe(statement);
      }

      expect(await stored()).toEqual({
        seasons: left + 1,
        players: (left + 1) * 4,
      });
      expect(await count()).toBe(left + 1);
    });
  });
});
