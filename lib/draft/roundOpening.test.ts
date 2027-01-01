// The rules of docs/features/extra-round-opening.md, with the moment given.
import { describe, expect, it } from "vitest";
import {
  planCancelling,
  planOpening,
  roundSection,
  type RoundSeason,
  type StoredRound,
} from "./roundOpening";

const STARTED = "2026-12-31T20:00:00.000Z";
const OPENED = "2027-02-05T15:00:00.000Z";
const FEBRUARY = new Date("2027-02-10T15:00:00Z");
const ANA = "ana@example.com";

const round = (number: number, dryMonth: number, picks = 0): StoredRound => ({
  number,
  dryMonth,
  createdAt: new Date(OPENED),
  openedBy: { name: "Ana" },
  _count: { picks },
});

const season = (
  extraRounds: StoredRound[] = [],
  picks = [{ createdAt: new Date("2026-12-31T23:00:00Z") }],
): RoundSeason => ({
  createdAt: new Date(STARTED),
  players: [{ user: { email: ANA } }],
  picks,
  extraRounds,
});

const asked = { year: 2027, startedAt: STARTED, email: ANA };
const died = (date: string) => [{ number: 1, date }];

describe("extra-round-opening: planOpening", () => {
  const plan = (
    month: number,
    stored: RoundSeason | null = season(),
    deaths = died("2027-03-01"),
    now = FEBRUARY,
    over: Partial<typeof asked> = {},
  ) => planOpening(stored, { ...asked, ...over, month }, deaths, now).step;

  it.each([
    ["no draft", () => plan(1, null), "undone"],
    [
      "another draft",
      () => plan(1, season(), [], FEBRUARY, { startedAt: OPENED }),
      "undone",
    ],
    [
      "a friend who does not play",
      () => plan(1, season(), [], FEBRUARY, { email: "eva@example.com" }),
      "not_a_player",
    ],
    ["no pick 20", () => plan(1, season([], [])), "not_over"],
    ["the current month", () => plan(2), "not_over"],
    [
      "the month of pick 20",
      () =>
        plan(1, season([], [{ createdAt: new Date("2027-01-02T12:00:00Z") }])),
      "too_early",
    ],
    [
      "a month that has its round",
      () => plan(1, season([round(6, 1)])),
      "done",
    ],
    [
      "a month with points",
      () => plan(1, season(), died("2027-01-31")),
      "had_points",
    ],
    ["a dry month just over", () => plan(1), "open"],
  ])("with %s", (_, run, step) => {
    expect(run()).toBe(step);
  });

  it("puts the round of an expired month before the expiry", () => {
    const may = new Date("2027-05-10T15:00:00Z");
    expect(plan(1, season([round(6, 1)]), [], may)).toBe("done");
    expect(plan(2, season([round(6, 1)]), [], may)).toBe("expired");
  });
});

describe("extra-round-opening: planCancelling", () => {
  const plan = (
    rounds: StoredRound[],
    number = 6,
    now = FEBRUARY,
    openedAt = OPENED,
  ) => planCancelling(season(rounds), { ...asked, number, openedAt }, now);
  const NEXT_YEAR = new Date("2028-01-01T03:00:00Z");

  it.each([
    ["no such round", () => plan([]), "done"],
    [
      "another opening",
      () => plan([round(6, 1)], 6, FEBRUARY, STARTED),
      "other_opening",
    ],
    ["a pick", () => plan([round(6, 1, 1)]), "has_picks"],
    ["a later round", () => plan([round(6, 1), round(7, 2)]), "not_last"],
    ["the year over", () => plan([round(6, 1)], 6, NEXT_YEAR), "round_closed"],
    ["the last round, no pick", () => plan([round(6, 1)]), "cancel"],
  ])("with %s", (_, run, step) => {
    expect(run()).toBe(step);
  });
});

describe("extra-round-opening: roundSection", () => {
  const at = (moment: string, rounds: StoredRound[] = []) =>
    roundSection(2027, season(rounds), [], new Date(moment));

  it.each([
    ["before the year", "2026-12-15T15:00:00Z"],
    ["in January of the year", "2027-01-15T15:00:00Z"],
    ["in the next January, of December", "2028-01-15T15:00:00Z"],
    ["a year later", "2028-02-15T15:00:00Z"],
  ])("has nothing %s", (_, moment) => {
    expect(at(moment)).toBeNull();
  });

  it("offers November in December, the last offer of a year", () => {
    expect(at("2027-12-31T15:00:00Z")).toEqual({
      offer: { number: 6, month: 11, until: "2027-12-31" },
    });
  });

  it("gives the round no more reopening once the next month is over", () => {
    expect(at("2027-03-01T03:00:00Z", [round(6, 1)])!.open!.until).toBeNull();
    expect(at("2027-03-01T02:59:59Z", [round(6, 1)])!.open!.until).toBe(
      "2027-02-28",
    );
  });
});
