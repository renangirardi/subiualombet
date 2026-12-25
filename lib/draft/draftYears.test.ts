import { afterEach, describe, expect, it } from "vitest";
import { draftYears, openYears } from "./draftYears";

const ZONE = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
afterEach(() => {
  process.env.TZ = ZONE;
});

// The first table of docs/features/draft-order.md.
const MOMENTS = [
  ["2026-12-01T02:59:59Z", 2026, 2027],
  ["2026-12-01T03:00:00Z", 2027, 2026],
  ["2027-01-01T02:59:59Z", 2027, 2026],
  ["2027-01-01T03:00:00Z", 2027, 2028],
] as const;

describe("draft-order criterion 2: the years, by São Paulo's calendar", () => {
  it.each(MOMENTS)(
    "at %s suggests %i, the other being %i",
    (moment, suggested, other) => {
      expect(draftYears(new Date(moment))).toMatchObject({ suggested, other });
    },
  );

  it.each(["UTC", "Pacific/Auckland", "America/Los_Angeles"])(
    "gives the same years on a server set to %s",
    (zone) => {
      process.env.TZ = zone;
      for (const [moment, suggested, other] of MOMENTS) {
        expect(draftYears(new Date(moment)), moment).toMatchObject({
          suggested,
          other,
        });
      }
    },
  );

  it("names the current and next years", () => {
    expect(draftYears(new Date("2026-12-31T12:00:00Z"))).toEqual({
      current: 2026,
      next: 2027,
      suggested: 2027,
      other: 2026,
    });
  });

  it.each([
    ["1999-06-01T12:00:00Z", [2000]],
    ["2100-06-01T12:00:00Z", [2100]],
    ["2101-06-01T12:00:00Z", []],
    ["2099-06-01T12:00:00Z", [2099, 2100]],
  ])("opens at %s only the years a season may have", (moment, years) => {
    expect(openYears(draftYears(new Date(moment)))).toEqual(years);
  });

  it("throws on an invalid moment instead of guessing a year", () => {
    expect(() => draftYears(new Date("never"))).toThrow(RangeError);
  });
});
