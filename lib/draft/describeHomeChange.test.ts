// docs/features/live-home.md, the table of announcements, as what changed.
import { describe, expect, it } from "vitest";
import { describeHomeChange, type HomeChange } from "./describeHomeChange";
import type { DraftState } from "./draftState";

const order = (year = 2027, startedAt = "a", hasPicks = false) => ({
  year,
  startedAt,
  hasPicks,
  players: [],
});
const ready = { kind: "ready" as const, years: [2027] };
const waiting = (missing: number) => ({
  kind: "waiting" as const,
  names: [],
  missing,
});
const state = (
  shown: DraftState["order"] = null,
  start: DraftState["start"] = null,
): DraftState => ({ order: shown, start });

describe("describeHomeChange", () => {
  it.each<[string, DraftState, DraftState, HomeChange]>([
    [
      "an order where there was none",
      state(null, ready),
      state(order()),
      { kind: "drawn", year: 2027 },
    ],
    [
      "another draft of the year",
      state(order()),
      state(order(2027, "b")),
      { kind: "redrawn", year: 2027 },
    ],
    [
      "another year's order",
      state(order()),
      state(order(2026)),
      { kind: "moved", year: 2026 },
    ],
    [
      "no order any more, told without who is missing",
      state(order()),
      state(null, waiting(1)),
      { kind: "gone", year: 2027 },
    ],
    [
      "the first pick",
      state(order()),
      state(order(2027, "a", true)),
      { kind: "picked" },
    ],
    [
      "fewer missing",
      state(null, waiting(3)),
      state(null, waiting(1)),
      { kind: "joined", count: 2, missing: 1 },
    ],
    [
      "more missing",
      state(null, waiting(1)),
      state(null, waiting(2)),
      { kind: "missing", missing: 2 },
    ],
    [
      "a start that must wait again",
      state(null, ready),
      state(null, waiting(1)),
      { kind: "missing", missing: 1 },
    ],
    [
      "someone missing where there was no start",
      state(order(), null),
      state(order(), waiting(1)),
      { kind: "missing", missing: 1 },
    ],
    [
      "someone missing, then a start",
      state(null, waiting(1)),
      state(null, ready),
      { kind: "ready" },
    ],
  ])("tells %s", (_, before, now, change) => {
    expect(describeHomeChange(before, now)).toEqual(change);
  });

  it.each<[string, DraftState, DraftState]>([
    ["nothing changed", state(order()), state(order())],
    [
      "the same count is missing",
      state(null, waiting(1)),
      state(null, waiting(1)),
    ],
    [
      "a start appears with no one having been missing",
      state(),
      state(null, ready),
    ],
    ["a start goes", state(order(), ready), state(order())],
    [
      "picks were deleted by hand",
      state(order(2027, "a", true)),
      state(order()),
    ],
    ["there was and is nothing", state(), state()],
  ])("tells nothing when %s", (_, before, now) => {
    expect(describeHomeChange(before, now)).toBeNull();
  });
});
