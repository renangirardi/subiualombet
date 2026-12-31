// docs/features/death-record.md: which dates count, and the sequence both
// requests are decided by. Pure, so the moment is given.
import { describe, expect, it } from "vitest";
import {
  dateLimits,
  dateProblem,
  datesOpen,
  isDay,
  planDeath,
  showDate,
  todayOfGame,
  turnsOf,
  type DeathSeason,
} from "./death";

const STARTED = "2027-01-05T12:00:00.000Z";
const TODAY = "2027-07-28";
const asked = (date = TODAY, over = {}) => ({
  year: 2027,
  startedAt: STARTED,
  number: 1,
  date,
  ...over,
});
/** The year's draft, with the death of the turn asked about, if any. */
const season = (died: string | null = null, picks = 20): DeathSeason => ({
  createdAt: new Date(STARTED),
  picks: [{ death: died ? { diedOn: new Date(`${died}T00:00:00Z`) } : null }],
  _count: { picks },
});

describe("todayOfGame", () => {
  it.each([
    ["2027-07-28T23:30:00-03:00", "2027-07-28"],
    ["2027-07-29T02:30:00Z", "2027-07-28"],
    ["2027-07-29T03:00:00Z", "2027-07-29"],
    ["2027-01-01T02:59:59Z", "2026-12-31"],
    ["2027-01-01T03:00:00Z", "2027-01-01"],
  ])("gives, at %s, the day %s of São Paulo", (moment, day) => {
    expect(todayOfGame(new Date(moment))).toBe(day);
  });
});

describe("isDay", () => {
  it.each(["2027-01-01", "2027-12-31", "2028-02-29"])("takes %s", (text) => {
    expect(isDay(text)).toBe(true);
  });

  it.each([
    "2027-02-29",
    "2027-04-31",
    "2027-13-01",
    "2027-00-10",
    "2027-07-00",
    "2027-7-28",
    "28/07/2027",
    "2027-07-28T00:00",
    " 2027-07-28",
    "2027-07-28 ",
    "+002027-07-28",
    "",
  ])("refuses %j", (text) => {
    expect(isDay(text)).toBe(false);
  });
});

describe("datesOpen", () => {
  it.each([
    ["2026-12-31", false],
    ["2027-01-01", true],
    ["2030-05-05", true],
  ])("on %s says %s for 2027", (today, open) => {
    expect(datesOpen(2027, today)).toBe(open);
  });
});

describe("dateLimits", () => {
  it.each([
    ["2027-07-28", "2027-07-28"],
    ["2027-12-31", "2027-12-31"],
    ["2028-03-01", "2027-12-31"],
  ])("on %s ends at %s, from 1 January", (today, max) => {
    expect(dateLimits(2027, today)).toStrictEqual({ min: "2027-01-01", max });
  });
});

describe("dateProblem", () => {
  it.each(["2027-01-01", TODAY])("has none for %s", (date) => {
    expect(dateProblem(date, 2027, TODAY)).toBeNull();
  });

  it.each([
    ["", "no_date"],
    ["2027-02-29", "no_date"],
    ["2026-12-31", "wrong_year"],
    ["2028-01-01", "wrong_year"],
    ["2027-07-29", "future"],
    ["2027-12-31", "future"],
  ])("finds %j to be %s", (date, problem) => {
    expect(dateProblem(date, 2027, TODAY)).toBe(problem);
  });

  it("takes 31 December of a year long past", () => {
    expect(dateProblem("2027-12-31", 2027, "2028-06-01")).toBeNull();
  });
});

describe("showDate", () => {
  it("writes day, month and year, without shifting the day", () => {
    expect(showDate("2027-01-01")).toBe("01/01/2027");
  });
});

describe("turnsOf", () => {
  it.each([
    [1, [1, 8, 9, 16, 17]],
    [2, [2, 7, 10, 15, 18]],
    [4, [4, 5, 12, 13, 20]],
  ])("gives the turns of place %i", (position, turns) => {
    expect(turnsOf(position)).toEqual(turns);
  });

  it("gives none to a place that is not in the order", () => {
    expect(turnsOf(5)).toEqual([]);
  });
});

describe.each(["record", "undo"] as const)(
  "planDeath, steps 3 and 4, to %s",
  (action) => {
    it.each([
      ["no draft", null, asked(), "undone"],
      [
        "another startedAt",
        season(),
        asked(TODAY, { startedAt: "2027-01-05T12:00:00.001Z" }),
        "undone",
      ],
      ["19 picks", season(null, 19), asked(), "not_over"],
      // Step 3 comes before 4, and 4 before 5.
      ["19 picks of another draft", season(null, 19), null, "undone"],
      ["19 picks and a bad date", season(null, 19), "bad", "not_over"],
    ] as const)("answers %s with %s", (_, found, request, step) => {
      const sent =
        request === null
          ? asked(TODAY, { startedAt: "2020-01-01T00:00:00.000Z" })
          : request === "bad"
            ? asked("2030-01-01")
            : request;
      expect(planDeath(action, found, sent, TODAY)).toBe(step);
    });
  },
);

describe("planDeath, steps 5 to 8, to record", () => {
  it.each([
    ["a date of another year", null, "2026-12-31", "bad_date"],
    ["a date after today", null, "2027-07-29", "bad_date"],
    ["a bad date for a turn with a death", TODAY, "2027-07-29", "bad_date"],
    ["the date already stored", TODAY, TODAY, "done"],
    ["another date stored", "2027-07-27", TODAY, "already_recorded"],
    ["nothing stored", null, TODAY, "write"],
  ])("answers %s", (_, died, date, step) => {
    expect(planDeath("record", season(died), asked(date), TODAY)).toBe(step);
  });
});

describe("planDeath, steps 5 to 7, to undo", () => {
  it.each([
    ["no death", null, TODAY, "done"],
    ["another date stored", "2027-07-29", TODAY, "changed"],
    ["the date on screen", TODAY, TODAY, "write"],
    // The undo checks no date rule: it only compares with what is stored.
    ["a stored date after today", "2027-12-31", "2027-12-31", "write"],
  ])("answers %s", (_, died, date, step) => {
    expect(planDeath("undo", season(died), asked(date), TODAY)).toBe(step);
  });
});

describe("extra-round criterion 4: the date of an extra name's death", () => {
  const PICKED = "2027-02-05";
  const extra = (date: string) => asked(date, { number: 21 });
  const plan = (date: string, pickedOn: string | null = PICKED) =>
    planDeath("record", season(), extra(date), TODAY, pickedOn);

  it.each([
    ["2027-02-04", "bad_date"],
    ["2027-02-05", "write"],
    ["2027-02-06", "write"],
  ])("answers %s with %s for a pick of 5 February", (date, step) => {
    expect(plan(date)).toBe(step);
  });

  it("has nothing to record or undo for a turn with no pick", () => {
    expect(plan(TODAY, null)).toBe("no_extra_pick");
    expect(planDeath("remove", season(), extra(TODAY), TODAY)).toBe(
      "no_extra_pick",
    );
  });

  it("still takes 1 January for turn 1", () => {
    expect(
      planDeath("record", season(), asked("2027-01-01"), TODAY, null),
    ).toBe("write");
  });

  it("gives a place its extra turns when told how many turns there are", () => {
    expect(turnsOf(4, 28)).toEqual([4, 5, 12, 13, 20, 21, 28]);
    expect(turnsOf(4)).toEqual([4, 5, 12, 13, 20]);
  });
});
