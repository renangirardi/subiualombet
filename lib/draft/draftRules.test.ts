import { describe, expect, it } from "vitest";
import { isSeasonYear, PLAYER_COUNT } from "./draftRules";

describe("draft-order: the ranges of a season", () => {
  it("has four players", () => {
    expect(PLAYER_COUNT).toBe(4);
  });

  it.each([2000, 2026, 2100])("accepts the year %i", (year) => {
    expect(isSeasonYear(year)).toBe(true);
  });

  it.each([1999, 2101, 0, -2026, 2026.5, NaN, Infinity])(
    "refuses the year %s",
    (year) => {
      expect(isSeasonYear(year)).toBe(false);
    },
  );
});
