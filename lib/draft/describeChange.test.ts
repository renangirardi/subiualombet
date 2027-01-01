import { describe, expect, it } from "vitest";
import { describeChange, turnNews } from "./describeChange";
import type { BoardView } from "./draftState";

const EARLY = "2027-01-05T12:00:00.000Z";
const LATE = "2027-01-06T12:00:00.000Z";
const NAMES = ["Caio", "Ana", "Duda", "Bia"];
const TWENTY = Array.from({ length: 20 }, (_, i) => `Nome ${i + 1}`);

function board(picks: string[], change: Partial<BoardView> = {}): BoardView {
  return {
    year: 2027,
    startedAt: EARLY,
    players: NAMES.map((name, index) => ({
      position: index + 1,
      name,
      imageUrl: null,
      listPosition: index,
    })),
    picks,
    onTurn: false,
    ownPosition: 2,
    ...change,
  };
}

const notOwn = () => false;

describe("describeChange", () => {
  it("tells one new pick, its friend and whose turn it is", () => {
    expect(describeChange(board([]), board(["Pelé"]), notOwn)).toEqual({
      kind: "picked",
      friend: "Caio",
      name: "Pelé",
      turn: { kind: "turnOf", friend: "Ana" },
    });
  });

  it("names the friend of a turn in a reversed round", () => {
    const before = board(TWENTY.slice(0, 4));
    expect(
      describeChange(before, board(TWENTY.slice(0, 5)), notOwn),
    ).toMatchObject({
      friend: "Bia",
      turn: { kind: "turnOf", friend: "Duda" },
    });
  });

  it("counts several new picks", () => {
    const now = board(TWENTY.slice(0, 3), { onTurn: true });
    expect(describeChange(board([]), now, notOwn)).toEqual({
      kind: "picks",
      count: 3,
      turn: { kind: "yours" },
    });
  });

  it("tells that the draft is over at pick 20", () => {
    const before = board(TWENTY.slice(0, 19));
    expect(describeChange(before, board(TWENTY), notOwn)).toMatchObject({
      kind: "picked",
      turn: { kind: "over" },
    });
  });

  it.each([
    ["a draw", null, "drawn"],
    ["another draw", board(["Pelé"], { startedAt: LATE }), "redrawn"],
  ])("tells %s, with who starts", (_, before, kind) => {
    expect(describeChange(before, board([]), notOwn)).toEqual({
      kind,
      year: 2027,
      turn: { kind: "starts", friend: "Caio" },
    });
  });

  it("tells a new draw that already has picks as a draw, with whose turn it is", () => {
    expect(describeChange(null, board(["Pelé"]), notOwn)).toEqual({
      kind: "drawn",
      year: 2027,
      turn: { kind: "turnOf", friend: "Ana" },
    });
  });

  it("tells an undone draft", () => {
    expect(describeChange(board([]), null, notOwn)).toEqual({
      kind: "undone",
      year: 2027,
    });
  });

  it("leaves out a pick saved on this page, asked about by draft, turn and name", () => {
    const asked: unknown[] = [];
    const own = (...pick: [string, number, string]) => {
      asked.push(pick);
      return pick[2] === "Zico";
    };
    const change = describeChange(board([]), board(["Pelé", "Zico"]), own);
    expect(change).toMatchObject({ kind: "picked", name: "Pelé" });
    expect(asked).toEqual([
      [EARLY, 1, "Pelé"],
      [EARLY, 2, "Zico"],
    ]);
  });

  it.each([
    ["nothing changed", board(["Pelé"]), board(["Pelé"])],
    ["a name was corrected", board(["Pele"]), board(["Pelé"])],
    ["picks were deleted by hand", board(["Pelé", "Zico"]), board(["Pelé"])],
    ["there is still no draft", null, null],
    ["whose place it is changed", board([]), board([], { ownPosition: 1 })],
  ])("tells nothing when %s", (_, before, now) => {
    expect(describeChange(before, now, notOwn)).toBeNull();
  });

  it("tells nothing when the only new pick was saved on this page", () => {
    expect(describeChange(board([]), board(["Pelé"]), () => true)).toBeNull();
  });

  it("leaves the friend's name empty when no player has the position", () => {
    const empty = board(["Pelé"], { players: [] });
    expect(describeChange(board([]), empty, notOwn)).toMatchObject({
      friend: "",
      turn: { kind: "turnOf", friend: "" },
    });
  });
});

describe("extra-round: why no turn is pending", () => {
  const picks = (count: number) =>
    Array.from({ length: count }, (_, i) => `Nome ${i + 1}`);

  it.each([
    ["the initial draft ends", 19, {}, { kind: "over" }],
    [
      "every extra round is full",
      23,
      { extraRounds: 1 },
      { kind: "extraFull", names: 6 },
    ],
  ])("tells that %s with its last pick", (_, before, extra, turn) => {
    const change = describeChange(
      board(picks(before), extra),
      board(picks(before + 1), extra),
      notOwn,
    );
    expect(change).toMatchObject({ kind: "picked", turn });
  });

  it("tells that the year closed a round with a turn left", () => {
    const closed = board(picks(20), { extraRounds: 1, extraClosed: true });
    expect(turnNews(closed)).toEqual({ kind: "extraClosed" });
  });

  it("tells whose turn it is in an extra round", () => {
    const after = board(picks(21), { extraRounds: 1 });
    expect(turnNews(after)).toEqual({ kind: "turnOf", friend: "Duda" });
  });
});

describe("extra-round-opening: telling of a round", () => {
  const rounds = (extraRounds?: number, picks = TWENTY) =>
    board(picks, extraRounds ? { extraRounds } : {});

  it.each([
    ["the first opened", rounds(), rounds(1), true, 6],
    ["a second opened", rounds(1), rounds(2), true, 7],
    ["the only one cancelled", rounds(1), rounds(), false, 6],
    ["the second cancelled", rounds(2), rounds(1), false, 7],
  ])("names the round: %s", (_, before, now, opened, number) => {
    expect(describeChange(before, now, notOwn)).toMatchObject({
      kind: "round",
      opened,
      number,
    });
  });

  it("tells the pick only when the same update brings one", () => {
    const now = rounds(1, [...TWENTY, "Jô"]);
    expect(describeChange(rounds(), now, notOwn)).toMatchObject({
      kind: "picked",
    });
  });
});
