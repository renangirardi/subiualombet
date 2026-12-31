// Criterion 1 of docs/features/draft-board.md: the snake.
import { describe, expect, it } from "vitest";
import {
  boardRounds,
  draftRounds,
  nextTurn,
  turnPosition,
} from "./turnPosition";

/** Every order the four can be drawn in. */
function orders(names: string[]): string[][] {
  if (names.length === 0) return [[]];
  return names.flatMap((first) =>
    orders(names.filter((each) => each !== first)).map((rest) => [
      first,
      ...rest,
    ]),
  );
}

const namesByRound = (order: string[]) =>
  draftRounds().map((round) =>
    round.turns.map((turn) => order[turn.position - 1]),
  );

describe("draft-board criterion 1: the snake", () => {
  it("gives the Brief's table for the order Caio, Ana, Duda, Bia", () => {
    const forward = ["Caio", "Ana", "Duda", "Bia"];
    const backward = ["Bia", "Duda", "Ana", "Caio"];
    expect(namesByRound(forward)).toEqual([
      forward,
      backward,
      forward,
      backward,
      forward,
    ]);
  });

  it("numbers the turns 1 to 20, four to each of five rounds", () => {
    expect(
      draftRounds().map((round) => [
        round.number,
        round.turns.map((turn) => turn.number),
      ]),
    ).toEqual([
      [1, [1, 2, 3, 4]],
      [2, [5, 6, 7, 8]],
      [3, [9, 10, 11, 12]],
      [4, [13, 14, 15, 16]],
      [5, [17, 18, 19, 20]],
    ]);
  });

  it("marks rounds 2 and 4 only as reversed", () => {
    expect(draftRounds().map((round) => round.reversed)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  it("answers turn by turn what the rounds say", () => {
    const turns = draftRounds().flatMap((round) => round.turns);
    for (const { number, position } of turns) {
      expect(turnPosition(number), `turn ${number}`).toBe(position);
    }
  });

  const all = orders(["Ana", "Bia", "Caio", "Duda"]);

  it("is checked against all 24 orders", () => {
    expect(new Set(all.map((order) => order.join())).size).toBe(24);
  });

  it.each(all.map((order) => [order.join(", "), order]))(
    "gives each friend one turn per round, rounds 2 and 4 reversed: %s",
    (_, order) => {
      const rounds = namesByRound(order);
      for (const round of rounds) {
        expect([...round].sort()).toEqual([...order].sort());
      }
      expect(rounds[1]).toEqual([...rounds[0]].reverse());
      expect(rounds[3]).toEqual([...rounds[0]].reverse());
      expect(rounds[2]).toEqual(rounds[0]);
      expect(rounds[4]).toEqual(rounds[0]);
    },
  );

  it.each([0, -1, 65, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses turn %s, which does not exist",
    (turn) => {
      expect(() => turnPosition(turn)).toThrow(RangeError);
    },
  );
});

describe("draft-picks criterion 1: the next turn", () => {
  it.each([
    [0, 1, 1],
    [3, 4, 4],
    [4, 5, 4],
    [19, 20, 4],
  ])("after %i picks is turn %i, of place %i", (picked, number, position) => {
    expect(nextTurn(picked)).toEqual({ number, position });
  });

  it("is none once twenty picks are saved", () => {
    expect(nextTurn(20)).toBeNull();
  });
});

/** The Brief's table: the first pick count of each row, and its rounds. */
const ORDER_AFTER: [number, number[], number | null][] = [
  [0, [1, 2, 3, 4, 5], 1],
  [4, [2, 3, 4, 5, 1], 2],
  [8, [3, 4, 5, 1, 2], 3],
  [12, [4, 5, 1, 2, 3], 4],
  [16, [5, 1, 2, 3, 4], 5],
  [20, [1, 2, 3, 4, 5], null],
];
const COUNTS = Array.from({ length: 21 }, (_, picked) => picked);

describe("current-round-first criterion 1: the order of the rounds", () => {
  it.each(COUNTS)("after %i picks follows the table", (picked) => {
    const [, order] = ORDER_AFTER.findLast(([from]) => picked >= from)!;
    const rounds = boardRounds(picked);
    expect(rounds.map((round) => round.number)).toEqual(order);
    // Each round keeps its turns and direction.
    const byNumber = [...rounds].sort(
      (one, other) => one.number - other.number,
    );
    expect(byNumber).toMatchObject(draftRounds());
  });
});

describe("current-round-first criterion 2: the state of each round", () => {
  it.each(COUNTS)("after %i picks", (picked) => {
    const [, , current] = ORDER_AFTER.findLast(([from]) => picked >= from)!;
    for (const { number, state } of boardRounds(picked)) {
      const expected =
        current === null || number > current
          ? null
          : number === current
            ? "current"
            : "finished";
      expect(state, `round ${number}`).toBe(expected);
    }
  });

  it.each([-1, 1.5, Number.NaN])(
    "refuses %s picks, which no draft has",
    (picked) => {
      expect(() => boardRounds(picked)).toThrow(RangeError);
    },
  );
});

describe("extra-round criterion 2: turns beyond the fifth round", () => {
  const FRIENDS = ["Caio", "Ana", "Duda", "Bia"];
  const owners = (turns: number[], order = FRIENDS) =>
    turns.map((turn) => order[turnPosition(turn) - 1]);

  it("gives the Brief's table for rounds 6 and 7", () => {
    expect(owners([21, 22, 23, 24])).toEqual(["Bia", "Duda", "Ana", "Caio"]);
    expect(owners([25, 26, 27, 28])).toEqual(["Caio", "Ana", "Duda", "Bia"]);
  });

  it.each(orders(FRIENDS))(
    "keeps the snake up to round 16 for %s, %s, %s, %s",
    (...order) => {
      const rounds = draftRounds(11).map((round) =>
        owners(
          round.turns.map((turn) => turn.number),
          order,
        ),
      );
      const backward = [...order].reverse();
      expect(rounds).toEqual(
        Array.from({ length: 16 }, (_, i) => (i % 2 ? backward : order)),
      );
    },
  );

  it("ends at turn 64 and leaves a closed round with no turn pending", () => {
    expect(nextTurn(63, { extraRounds: 11 })).toEqual({
      number: 64,
      position: 1,
    });
    expect(nextTurn(64, { extraRounds: 11 })).toBeNull();
    expect(() => turnPosition(65)).toThrow(RangeError);
    expect(nextTurn(20, { extraRounds: 1, extraClosed: true })).toBeNull();
    // The first five rounds never close.
    expect(nextTurn(19, { extraRounds: 1, extraClosed: true })?.number).toBe(
      20,
    );
  });

  it("lists the current round first, then those to come, then the finished", () => {
    const listed = boardRounds(24, { extraRounds: 2 });
    expect(listed.map((round) => [round.number, round.state])).toEqual([
      [7, "current"],
      ...[1, 2, 3, 4, 5, 6].map((number) => [number, "finished"]),
    ]);
  });
});
