import { describe, expect, it } from "vitest";
import type { BoardView } from "./draftState";
import { boardAfterPage, isOver, sameBoard, showsPick } from "./liveBoard";

const EARLY = "2027-01-05T12:00:00.000Z";
const LATE = "2027-01-05T12:00:00.001Z";

function board(change: Partial<BoardView> = {}): BoardView {
  return {
    year: 2027,
    startedAt: EARLY,
    players: ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
      position: index + 1,
      name,
      imageUrl: null,
      listPosition: index,
    })),
    picks: ["Pelé"],
    onTurn: false,
    ownPosition: 1,
    ...change,
  };
}

const withPlayer = (change: Partial<BoardView["players"][number]>) => {
  const [first, ...rest] = board().players;
  return board({ players: [{ ...first, ...change }, ...rest] });
};

const TWENTY = Array.from({ length: 20 }, (_, i) => `Nome ${i}`);

describe("isOver", () => {
  it("is true at 20 picks", () => {
    expect(isOver(board({ picks: TWENTY }))).toBe(true);
  });

  it.each([
    ["no draft", null],
    ["no pick", board({ picks: [] })],
    ["19 picks", board({ picks: TWENTY.slice(1) })],
  ])("is false with %s", (_, shown) => {
    expect(isOver(shown)).toBe(false);
  });
});

describe("sameBoard", () => {
  it("is true for two copies of one content, and for no draft twice", () => {
    expect(sameBoard(board(), board())).toBe(true);
    expect(sameBoard(null, null)).toBe(true);
  });

  it.each([
    ["the year", board({ year: 2028 })],
    ["the draft", board({ startedAt: LATE })],
    ["a friend's position", withPlayer({ position: 4 })],
    ["a friend's name", withPlayer({ name: "Caio Silva" })],
    ["a photo", withPlayer({ imageUrl: "https://example.com/a.png" })],
    ["a place in the list", withPlayer({ listPosition: null })],
    ["a corrected name", board({ picks: ["Pele"] })],
    ["one more pick", board({ picks: ["Pelé", "Zico"] })],
    ["whether it is one's turn", board({ onTurn: true })],
    ["whose place it is", board({ ownPosition: null })],
    ["no draft any more", null],
  ])("is false when %s differs", (_, other) => {
    expect(sameBoard(board(), other)).toBe(false);
    expect(sameBoard(other, board())).toBe(false);
  });
});

describe("showsPick", () => {
  const pick = { startedAt: EARLY, number: 1, name: "Pelé" };

  it("is true for that name in that turn of that draft", () => {
    expect(showsPick(board(), pick)).toBe(true);
  });

  it.each([
    ["another draft", board(), { ...pick, startedAt: LATE }],
    ["another turn", board(), { ...pick, number: 2 }],
    ["another spelling", board(), { ...pick, name: "Pele" }],
    ["no draft", null, pick],
  ])("is false for %s", (_, shown, asked) => {
    expect(showsPick(shown, asked)).toBe(false);
  });
});

describe("boardAfterPage", () => {
  const two = board({ picks: ["Pelé", "Zico"] });
  const later = board({ startedAt: LATE, picks: [] });

  it.each([
    ["has fewer picks", two, board()],
    ["is of an earlier draft", later, board()],
    ["has no draft", two, null],
  ])("takes a page that %s when no update met its call", (_, shown, page) => {
    expect(boardAfterPage(shown, page, false)).toEqual({
      board: page,
      applied: true,
      askAgain: false,
    });
  });

  it.each([
    ["the later draft is the page's", two, later, later],
    ["the later draft is the shown one", later, two, later],
    ["the page has more picks", board(), two, two],
    ["the shown board has more picks", two, board(), two],
  ])("keeps the newer board when %s", (_, shown, page, stays) => {
    expect(boardAfterPage(shown, page, true)).toEqual({
      board: stays,
      applied: stays === page,
      askAgain: false,
    });
  });

  it.each([
    ["the draft and the picks match", board({ picks: ["Edson"] }), board()],
    ["the shown board has no draft", null, board()],
    ["the page has no draft", board(), null],
    ["neither has a draft", null, null],
  ])("takes the page and asks again when %s", (_, shown, page) => {
    expect(boardAfterPage(shown, page, true)).toEqual({
      board: page,
      applied: true,
      askAgain: true,
    });
  });
});

describe("extra-round: live updates", () => {
  it.each([
    ["an extra turn is pending", { extraRounds: 1 }, false],
    ["its round is closed", { extraRounds: 1, extraClosed: true }, true],
  ])("asks or stops with 20 picks when %s", (_, extra, over) => {
    expect(isOver(board({ picks: TWENTY, ...extra }))).toBe(over);
  });

  it.each([
    ["a round opened", {}, { extraRounds: 1 }],
    ["a second round", { extraRounds: 1 }, { extraRounds: 2 }],
    [
      "the year closing it",
      { extraRounds: 1, extraClosed: false },
      { extraRounds: 1, extraClosed: true },
    ],
  ])("sees %s as a change", (_, one, other) => {
    expect(sameBoard(board(one), board(other))).toBe(false);
  });
});
