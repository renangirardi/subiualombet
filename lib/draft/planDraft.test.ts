import { describe, expect, it } from "vitest";
import { draftYears } from "./draftYears";
import { planDraft } from "./planDraft";

// December 2026: 2027 is suggested and 2026 is the other year.
const years = draftYears(new Date("2026-12-15T12:00:00Z"));

describe("draft-order criterion 2: what `/` shows and offers", () => {
  it.each([
    ["suggested only", [2027], 2027, []],
    ["both years", [2026, 2027], 2027, []],
    ["the other year only", [2026], 2026, [2027]],
    ["neither year", [], null, [2027, 2026]],
    ["only an older year", [2025], null, [2027, 2026]],
    ["only a later year", [2028], null, [2027, 2026]],
  ])("with %s started", (_, started, shownYear, startable) => {
    expect(planDraft(years, started)).toEqual({ shownYear, startable });
  });

  it("offers the current year first outside December", () => {
    const june = draftYears(new Date("2026-06-15T12:00:00Z"));
    expect(planDraft(june, []).startable).toEqual([2026, 2027]);
  });

  it.each([
    ["2100-06-15T12:00:00Z", [2100]],
    ["2100-12-15T12:00:00Z", [2100]],
    ["2101-06-15T12:00:00Z", []],
  ])("offers at %s no year outside the range", (moment, startable) => {
    expect(planDraft(draftYears(new Date(moment)), []).startable).toEqual(
      startable,
    );
  });
});
