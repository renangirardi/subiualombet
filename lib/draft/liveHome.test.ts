// docs/features/live-home.md: "Over", "change", "Which state wins" and "A lost
// answer".
import { describe, expect, it } from "vitest";
import type { DraftState } from "./draftState";
import {
  homeAfterPage,
  isHomeOver,
  readFailedUndo,
  sameHome,
  showsStart,
} from "./liveHome";

const EARLY = "2027-01-05T12:00:00.000Z";
const LATE = "2027-01-05T12:00:00.001Z";

const player = {
  position: 1,
  name: "Ana",
  imageUrl: null,
  listPosition: 0,
};
const order = (
  year = 2027,
  startedAt = EARLY,
  hasPicks = false,
  players = [player],
) => ({ year, startedAt, hasPicks, players });
const ready = (...years: number[]) => ({ kind: "ready" as const, years });
const waiting = (missing: number, ...names: string[]) => ({
  kind: "waiting" as const,
  names,
  missing,
});
const state = (
  shown: DraftState["order"] = null,
  start: DraftState["start"] = null,
): DraftState => ({ order: shown, start });

describe("isHomeOver", () => {
  it.each<[string, DraftState, boolean]>([
    ["someone is missing", state(null, waiting(1)), false],
    ["there is a start", state(null, ready(2027)), false],
    ["the order has no pick", state(order()), false],
    ["the order has no pick, with a start", state(order(), ready(2028)), false],
    [
      "the order has picks, with a start",
      state(order(2028, EARLY, true), ready(2027)),
      false,
    ],
    [
      "the order has picks, with someone missing",
      state(order(2028, EARLY, true), waiting(1)),
      false,
    ],
    ["the order has picks and no start", state(order(2027, EARLY, true)), true],
    ["there is neither order nor start", state(), false],
  ])("when %s", (_, shown, over) => {
    expect(isHomeOver(shown)).toBe(over);
  });
});

describe("sameHome", () => {
  const base = state(order(), waiting(2, "Ana", "Bia"));
  const withPlayer = (changes: object) =>
    state(
      order(2027, EARLY, false, [{ ...player, ...changes }]),
      waiting(2, "Ana", "Bia"),
    );

  it("is true for equal content in other objects", () => {
    expect(sameHome(base, structuredClone(base))).toBe(true);
  });

  it.each<[string, DraftState]>([
    ["the order goes", state(null, base.start)],
    ["the year", state(order(2028), base.start)],
    ["the moment", state(order(2027, LATE), base.start)],
    ["a first pick", state(order(2027, EARLY, true), base.start)],
    ["a place", withPlayer({ position: 2 })],
    ["a name", withPlayer({ name: "Anna" })],
    ["a photo", withPlayer({ imageUrl: "https://x.test/a.png" })],
    ["a list place", withPlayer({ listPosition: null })],
    ["the start goes", state(order(), null)],
    ["the kind of start", state(order(), ready(2028))],
    ["the count missing", state(order(), waiting(1, "Ana", "Bia"))],
    ["a name of who is in", state(order(), waiting(2, "Ana", "Bea"))],
  ])("is false when this differs: %s", (_, other) => {
    expect(sameHome(base, other)).toBe(false);
  });

  it("is false when only the years offered differ, their order included", () => {
    const one = state(null, ready(2027, 2028));
    expect(sameHome(one, state(null, ready(2028, 2027)))).toBe(false);
    expect(sameHome(one, state(null, ready(2027)))).toBe(false);
  });
});

describe("homeAfterPage", () => {
  const early = state(order(2027, EARLY));
  const late = state(order(2027, LATE));
  const picked = state(order(2027, EARLY, true));
  const open = state(order(2027, EARLY), ready(2028));
  const taken = (value: DraftState, askAgain = false) => ({
    value,
    applied: true,
    askAgain,
  });
  const kept = (value: DraftState) => ({
    value,
    applied: false,
    askAgain: false,
  });

  it.each<[string, DraftState, DraftState]>([
    ["older", late, early],
    ["without the pick", picked, early],
    ["without an order", late, state()],
  ])(
    "takes a page that is %s when no update met the call",
    (_, shown, page) => {
      expect(homeAfterPage(shown, page, false)).toEqual(taken(page));
    },
  );

  it.each<[string, DraftState, DraftState, ReturnType<typeof taken>]>([
    ["the shown draft is later", late, early, kept(late)],
    ["the page's draft is later", early, late, taken(late)],
    ["only the shown one has a pick", picked, open, kept(picked)],
    ["only the page's has a pick", open, picked, taken(picked)],
    [
      "a later draft without a pick meets an earlier one with it",
      late,
      picked,
      kept(late),
    ],
    ["the page has no order", early, state(), taken(state(), true)],
    ["the shown state has no order", state(), early, taken(early, true)],
    [
      "the years differ",
      state(order(2028, LATE, true)),
      early,
      taken(early, true),
    ],
    ["the two are alike", open, early, taken(early, true)],
  ])("when an update met the call and %s", (_, shown, page, expected) => {
    expect(homeAfterPage(shown, page, true)).toEqual(expected);
  });
});

describe("a lost answer", () => {
  const asked = { year: 2027, startedAt: EARLY };

  it.each<[string, DraftState, string | null]>([
    ["that draft with a pick", state(order(2027, EARLY, true)), "picked"],
    ["a newer draft of the year", state(order(2027, LATE)), "replaced"],
    ["no order", state(), null],
    ["another year's order", state(order(2028, LATE)), null],
    ["that draft with no pick", state(order()), "failed"],
    [
      "an older draft of the year",
      state(order(2027, "2027-01-01T00:00:00.000Z", true)),
      "failed",
    ],
  ])("to an undo, with %s on screen", (_, shown, problem) => {
    expect(readFailedUndo(shown, asked)).toBe(problem);
  });

  it.each<[string, DraftState, boolean]>([
    ["an order of that year", state(order()), true],
    ["another year's order", state(order(2028)), false],
    ["no order", state(), false],
  ])("to a start, with %s on screen", (_, shown, done) => {
    expect(showsStart(shown, 2027)).toBe(done);
  });
});
