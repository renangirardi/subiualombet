import { describe, expect, it } from "vitest";
import { allTold, isOwnPick, stillTold, untoldPicks } from "./announcement";
import type { BoardView } from "./draftState";

const STARTED = "2027-01-05T12:00:00.000Z";
const AGAIN = "2027-01-05T12:05:00.000Z";

/** Duda's board by default: she is third, with turns 3, 6, 11, 14 and 19. */
function board(
  picks: string[] = [],
  { own = 3 as number | null, startedAt = STARTED } = {},
): BoardView {
  const players = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
    position: index + 1,
    name,
    imageUrl: null,
    listPosition: index,
  }));
  return {
    year: 2027,
    startedAt,
    players,
    picks,
    onTurn: false,
    ownPosition: own,
  };
}

const twenty = Array.from({ length: 20 }, (_, i) => `Nome ${i + 1}`);
const numbers = (picks: { number: number }[]) =>
  picks.map((pick) => pick.number);

describe("allTold", () => {
  it("counts every pick on the board as told", () => {
    expect(allTold(board(["a", "b"]))).toEqual({
      startedAt: STARTED,
      picks: 2,
    });
  });

  it("counts nothing for a year without a draft", () => {
    expect(allTold(null)).toEqual({ startedAt: null, picks: 0 });
  });
});

describe("stillTold", () => {
  const told = { startedAt: STARTED, picks: 2 };

  it("keeps the same object when picks are added", () => {
    expect(stillTold(told, board(["a", "b", "c"]))).toBe(told);
  });

  it("keeps the same object when the count is the same", () => {
    expect(stillTold(told, board(["a", "x"]))).toBe(told);
  });

  it("forgets picks deleted by hand", () => {
    expect(stillTold(told, board(["a"]))).toEqual({ ...told, picks: 1 });
  });

  it("tells a draft that replaces another whole", () => {
    const after = board(["a", "b", "c"], { startedAt: AGAIN });
    expect(stillTold(told, after)).toEqual({ startedAt: AGAIN, picks: 3 });
  });

  it("tells a draft that appears whole", () => {
    const none = allTold(null);
    expect(stillTold(none, board(["a"]))).toEqual({
      startedAt: STARTED,
      picks: 1,
    });
  });

  it("forgets everything when the draft is undone", () => {
    expect(stillTold(told, null)).toEqual({ startedAt: null, picks: 0 });
  });
});

describe("isOwnPick", () => {
  it("is so for the turns of the snake that are the friend's", () => {
    const own = twenty
      .map((_, i) => i + 1)
      .filter((turn) => isOwnPick(board(), turn));
    expect(own).toEqual([3, 6, 11, 14, 19]);
  });

  it("is never so for who is not a player", () => {
    expect(isOwnPick(board([], { own: null }), 1)).toBe(false);
  });

  it("is never so without a board", () => {
    expect(isOwnPick(null, 1)).toBe(false);
  });
});

describe("untoldPicks", () => {
  const told = (picks: number) => ({ startedAt: STARTED, picks });

  it("lists the picks beyond the told ones in turn order, without one's own", () => {
    expect(untoldPicks(told(0), board(["a", "b", "c", "d"]))).toEqual([
      { number: 1, friend: "Caio", name: "a" },
      { number: 2, friend: "Ana", name: "b" },
      { number: 4, friend: "Bia", name: "d" },
    ]);
  });

  it("lists nothing already told", () => {
    expect(untoldPicks(told(2), board(["a", "b"]))).toEqual([]);
  });

  it("lists nothing when only one's own pick is new", () => {
    expect(untoldPicks(told(2), board(["a", "b", "c"]))).toEqual([]);
  });

  it.each([
    ["a player, 15", 3, 15],
    ["someone who is not a player, 20", null, 20],
  ])("lists at most, for %s of the whole draft", (_, own, count) => {
    expect(untoldPicks(told(0), board(twenty, { own }))).toHaveLength(count);
  });

  it("numbers pick 20 as Bia's", () => {
    expect(untoldPicks(told(19), board(twenty))).toEqual([
      { number: 20, friend: "Bia", name: "Nome 20" },
    ]);
  });

  it("lists by the place of whoever is looking now", () => {
    const picks = board(["a", "b", "c"], { own: 1 });
    expect(numbers(untoldPicks(told(0), picks))).toEqual([2, 3]);
  });

  it("lists nothing without a board", () => {
    expect(untoldPicks(told(0), null)).toEqual([]);
  });

  it("lists nothing of a draft other than the one told", () => {
    const other = board(["a"], { startedAt: AGAIN });
    expect(untoldPicks(told(0), other)).toEqual([]);
  });
});
