// The year in the address of a draft's page (docs/features/draft-board.md,
// "Which years open").
import { describe, expect, it } from "vitest";
import { parseSeasonYear } from "./parseSeasonYear";

describe("draft-board: the year written in an address", () => {
  it.each([
    ["2000", 2000],
    ["2027", 2027],
    ["2100", 2100],
  ])("reads %j as %i", (text, year) => {
    expect(parseSeasonYear(text)).toBe(year);
  });

  it.each([
    "1999",
    "2101",
    "0000",
    "9999",
    "",
    "27",
    "02027",
    "20270",
    "2027.0",
    "+2027",
    "-2027",
    "2e03",
    "0x7e",
    "abc",
    " 2027",
    "2027 ",
    "2027\n",
    "%202027",
    "２０２７",
    "٢٠٢٧",
  ])("refuses %j", (text) => {
    expect(parseSeasonYear(text)).toBeNull();
  });
});
