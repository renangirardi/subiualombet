// docs/features/pick-from-list.md, "What happens around the open list".
import { describe, expect, it } from "vitest";
import { listClosing, type ShownTurn } from "./listClosing";

const STARTED = "2027-01-05T12:00:00.000Z";
const listed = { year: 2027, startedAt: STARTED, number: 4 };
const same: ShownTurn = { startedAt: STARTED, picked: 3, onTurn: true };

describe("pick-from-list criterion 5: what closes the open list", () => {
  it("keeps it while the turn is this friend's, through corrections", () => {
    expect(listClosing(listed, same)).toBeNull();
  });

  it.each<[string, Partial<ShownTurn>, string | null]>([
    ["this turn gets a pick", { picked: 4 }, "turn_over"],
    ["the 20th turn gets a pick", { picked: 20, onTurn: false }, "turn_over"],
    ["the draft is undone", { startedAt: null, picked: 0 }, null],
    ["the draft is replaced", { startedAt: "other", picked: 0 }, "undone"],
    ["another friend, not on turn, signs in", { onTurn: false }, null],
  ])("closes it when %s", (_, change, problem) => {
    expect(listClosing(listed, { ...same, ...change })).toEqual({ problem });
  });

  it("tells of the newer draft, not of the turn, when both changed", () => {
    const shown = { startedAt: "other", picked: 9, onTurn: false };
    expect(listClosing(listed, shown)).toEqual({ problem: "undone" });
  });
});

describe("extra-round-opening: a list of a round that is gone", () => {
  const listed = { year: 2027, startedAt: STARTED, number: 25 };
  const shown = { startedAt: STARTED, picked: 24, onTurn: false };

  it.each([
    ["its round cancelled", 24, { problem: "round_closed" }],
    ["its round still there, and the turn another's", 28, { problem: null }],
  ])("closes with %s", (_, turns, closing) => {
    expect(listClosing(listed, { ...shown, turns })).toStrictEqual(closing);
  });
});
