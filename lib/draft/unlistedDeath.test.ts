import { describe, expect, it } from "vitest";
import {
  planUnlisted,
  samePerson,
  type UnlistedRequest,
  type UnlistedSeason,
} from "./unlistedDeath";

const STARTED = "2027-01-05T12:00:00.000Z";
const TODAY = "2027-07-28";

const ASKED: UnlistedRequest = {
  year: 2027,
  startedAt: STARTED,
  name: "Tim Maia",
  date: TODAY,
};

function season(changes: Partial<UnlistedSeason> = {}): UnlistedSeason {
  const picks = Array.from({ length: 20 }, (_, index) => ({
    normalizedName: index === 1 ? "elis" : `famoso ${index + 1}`,
  }));
  return {
    createdAt: new Date(STARTED),
    picks,
    unlistedDeaths: [],
    ...changes,
  };
}

const stored = (date: string) => ({
  unlistedDeaths: [{ diedOn: new Date(`${date}T00:00:00Z`) }],
});
const ACTIONS = ["record", "undo"] as const;

describe("samePerson", () => {
  it.each([
    ["Jô Soares", "JO SOARES"],
    ["Tim Maia", "tim maia"],
    ["D'Ávila", "D’Avila"],
  ])("takes %s and %s as the same", (one, other) => {
    expect(samePerson(one, other)).toBe(true);
  });

  it.each([
    ["Pelé", "Edson"],
    ["Tim Maia", "Tim Maria"],
    ["Tim Maia", "TimMaia"],
  ])("takes %s and %s as two people", (one, other) => {
    expect(samePerson(one, other)).toBe(false);
  });
});

describe.each(ACTIONS)("planUnlisted, the checks of both: %s", (action) => {
  const plan = (found: UnlistedSeason | null) =>
    planUnlisted(action, found, ASKED, TODAY);

  it("is undone with no draft in the year", () => {
    expect(plan(null)).toBe("undone");
  });

  it("is undone for a draft of another moment, even an incomplete one", () => {
    const other = new Date(Date.parse(STARTED) + 1);
    expect(plan(season({ createdAt: other, picks: [] }))).toBe("undone");
  });

  it("is not over with 19 picks", () => {
    expect(plan(season({ picks: season().picks.slice(1) }))).toBe("not_over");
  });
});

describe("planUnlisted: to record", () => {
  const plan = (
    changes: Partial<UnlistedRequest> = {},
    found = season(),
    today = TODAY,
  ) => planUnlisted("record", found, { ...ASKED, ...changes }, today);

  it.each(["2027-01-01", TODAY])("writes %s", (date) => {
    expect(plan({ date })).toBe("write");
  });

  it.each(["2027-07-29", "2026-12-31", "2028-01-01", "2027-02-29", ""])(
    "refuses the date %j",
    (date) => {
      expect(plan({ date })).toBe("bad_date");
    },
  );

  it("looks at the date before the lists", () => {
    expect(plan({ name: "Elis", date: "2027-07-29" })).toBe("bad_date");
  });

  it.each(["Elis", "ÉLIS", "elis"])("says %s is on a list", (name) => {
    expect(plan({ name })).toBe("on_list");
  });

  it("says a listed name is on a list even when it is also recorded here", () => {
    expect(plan({ name: "Elis" }, season(stored(TODAY)))).toBe("on_list");
  });

  it("is done when it is stored with this date", () => {
    expect(plan({}, season(stored(TODAY)))).toBe("done");
  });

  it("is already recorded when it is stored with another date", () => {
    expect(plan({}, season(stored("2027-07-27")))).toBe("already_recorded");
  });
});

describe("planUnlisted: to undo", () => {
  const plan = (found: UnlistedSeason, date = TODAY, name = ASKED.name) =>
    planUnlisted("undo", found, { ...ASKED, name, date }, TODAY);

  it("is done when there is no such name", () => {
    expect(plan(season())).toBe("done");
  });

  it("is changed when the record has another date", () => {
    expect(plan(season(stored("2027-07-27")))).toBe("changed");
  });

  it("deletes a record with this date", () => {
    expect(plan(season(stored(TODAY)))).toBe("write");
  });

  it("deletes a record whose name a pick was since corrected to", () => {
    expect(plan(season(stored(TODAY)), TODAY, "Elis")).toBe("write");
  });
});
