// docs/features/scoreboard.md: points, order, places and who is ahead or won.
// Pure, over the view a friend is given.
import { describe, expect, it } from "vitest";
import { overView, type StoredCaptain } from "./captain";
import { scoreboard } from "./scoreboard";

const NAMES = ["Caio", "Ana", "Duda", "Bia"];
const PICKS = Array.from({ length: 20 }, (_, index) => `Famoso ${index + 1}`);
/** Caio has no captain; Ana's is turn 2, Duda's 3 and Bia's 4. */
const EXAMPLE = [null, 2, 3, 4];
const DEATHS = [11, 2, 6, 1];
const ALL = Array.from({ length: 20 }, (_, index) => index + 1);

/** The view of the friend in this place (Caio's is 1), or of a non-player. */
function viewOf(
  own: number | null,
  captains: (number | null)[] = EXAMPLE,
  deaths: number[] = DEATHS,
) {
  const players = NAMES.map((name, index) => ({
    position: index + 1,
    name,
    imageUrl: null,
    listPosition: index,
  }));
  const stored: StoredCaptain[] = captains.map((number, index) => ({
    position: index + 1,
    number,
  }));
  return overView(
    {
      year: 2027,
      startedAt: "2027-01-05T12:00:00.000Z",
      players,
      picks: PICKS,
      onTurn: false,
      ownPosition: own,
    },
    stored,
    deaths.map((number) => ({ number, date: "2027-07-28" })),
  );
}

const rows = (board: ReturnType<typeof scoreboard>) =>
  board.standings.map(({ player, place, points }) => [
    player.name,
    place,
    points,
  ]);
const said = ({ verdict }: ReturnType<typeof scoreboard>) => [
  verdict.kind,
  "first" in verdict ? verdict.first.map((player) => player.name) : [],
];

describe("scoreboard: the example's table", () => {
  it.each([
    ["Ana", 2],
    ["Duda", 3],
    ["Bia", 4],
    ["a friend who is not a player", null],
  ])("gives %s the captains' extra points", (_, own) => {
    const board = scoreboard(viewOf(own), true);
    expect(rows(board)).toStrictEqual([
      ["Ana", 1, 2],
      ["Duda", 1, 2],
      ["Caio", 3, 1],
      ["Bia", 4, 0],
    ]);
    expect(said(board)).toStrictEqual(["won", ["Ana", "Duda"]]);
    expect(board.choosing).toBe(false);
  });

  it("counts every death 1 for Caio, who has no captain, and names no winner", () => {
    const board = scoreboard(viewOf(1), true);
    expect(rows(board)).toStrictEqual([
      ["Duda", 1, 2],
      ["Caio", 2, 1],
      ["Ana", 2, 1],
      ["Bia", 4, 0],
    ]);
    expect(said(board)).toStrictEqual(["choose_first", []]);
    expect(board.choosing).toBe(true);
  });

  it("counts turn 1 as 2 once Caio chooses it, dead as it is", () => {
    const board = scoreboard(viewOf(1, [1, 2, 3, 4]), true);
    expect(rows(board)).toStrictEqual([
      ["Caio", 1, 2],
      ["Ana", 1, 2],
      ["Duda", 1, 2],
      ["Bia", 4, 0],
    ]);
    expect(said(board)).toStrictEqual(["won", ["Caio", "Ana", "Duda"]]);
  });
});

describe("scoreboard: points and places", () => {
  it("gives four friends at zero, in draft order and with no place, with no death", () => {
    const board = scoreboard(viewOf(2, EXAMPLE, []), false);
    expect(rows(board)).toStrictEqual(NAMES.map((name) => [name, null, 0]));
    expect(said(board)).toStrictEqual(["no_death", []]);
  });

  it("gives 6 to whoever has all five names dead, captain included", () => {
    const board = scoreboard(viewOf(2, EXAMPLE, [2, 7, 10, 15, 18]), false);
    expect(rows(board)[0]).toStrictEqual(["Ana", 1, 6]);
  });

  it("gives every friend 6 once all 20 are dead and all four have captains", () => {
    const board = scoreboard(viewOf(null, [1, 2, 3, 4], ALL), true);
    expect(rows(board)).toStrictEqual(NAMES.map((name) => [name, 1, 6]));
    expect(said(board)).toStrictEqual(["won", NAMES]);
  });

  it("gives a friend with no captain 1 for each death in their list", () => {
    const board = scoreboard(viewOf(2, EXAMPLE, [1, 8, 9, 16, 17]), false);
    expect(rows(board)[0]).toStrictEqual(["Caio", 1, 5]);
  });

  it("skips the places after a tie of three, and the tied keep the draft order", () => {
    const board = scoreboard(viewOf(null, [], [4, 3, 2]), false);
    expect(rows(board)).toStrictEqual([
      ["Ana", 1, 1],
      ["Duda", 1, 1],
      ["Bia", 1, 1],
      ["Caio", 4, 0],
    ]);
  });

  it("gives nothing for a turn that is in no list", () => {
    const board = scoreboard(viewOf(null, EXAMPLE, [21]), false);
    expect(board.standings.map(({ points }) => points)).toEqual([0, 0, 0, 0]);
  });
});

describe("scoreboard: ahead while the year runs", () => {
  it("names those in first place as ahead, never as winners", () => {
    const board = scoreboard(viewOf(2), false);
    expect(said(board)).toStrictEqual(["ahead", ["Ana", "Duda"]]);
  });

  it("does not call it for a lead that no one can reach", () => {
    const deaths = [2, 7, 10, 15, 18];
    const board = scoreboard(viewOf(2, EXAMPLE, deaths), false);
    expect(said(board)).toStrictEqual(["ahead", ["Ana"]]);
  });

  it("gives Caio, before his choice, a lead from the reduced points", () => {
    expect(said(scoreboard(viewOf(1), false))).toStrictEqual([
      "ahead",
      ["Duda"],
    ]);
  });
});

describe("scoreboard: no hint of a captain", () => {
  it.each([
    ["while the year runs", false],
    ["after it", true],
  ])("gives Caio the same whichever Ana and Duda chose, %s", (_, yearOver) => {
    const boards = [2, 18].flatMap((ana) =>
      [6, 3].map((duda) =>
        scoreboard(viewOf(1, [null, ana, duda, 4]), yearOver),
      ),
    );
    for (const board of boards) expect(board).toStrictEqual(boards[0]);
  });
});

describe("extra-round criterion 5: points over all the names", () => {
  it("gives 17 to who has all 16 names dead, the captain among them", () => {
    const picks = Array.from({ length: 64 }, (_, i) => `Famoso ${i + 1}`);
    const players = NAMES.map((name, index) => ({
      position: index + 1,
      name,
      imageUrl: null,
      listPosition: index,
    }));
    const view = overView(
      {
        year: 2027,
        startedAt: "2027-01-05T12:00:00.000Z",
        players,
        picks,
        onTurn: false,
        ownPosition: 1,
        extraRounds: 11,
      },
      [{ position: 1, number: 1 }],
      picks.map((_, i) => ({ number: i + 1, date: "2027-12-31" })),
    );
    expect(rows(scoreboard(view, true))).toEqual([
      ["Caio", 1, 17],
      ["Ana", 2, 16],
      ["Duda", 2, 16],
      ["Bia", 2, 16],
    ]);
  });
});
