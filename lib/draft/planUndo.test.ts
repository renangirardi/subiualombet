// The order of the checks of an undo (docs/features/draft-undo.md, "The server
// decides in this sequence", steps 2 to 5).
import { describe, expect, it } from "vitest";
import { draftYears } from "./draftYears";
import { planUndo } from "./planUndo";

// June 2026: 2026 is suggested and 2027 is the other year.
const june = draftYears(new Date("2026-06-15T12:00:00Z"));
const SAVED = "2026-06-01T12:00:00.000Z";
const NEWER = "2026-06-01T12:00:00.001Z";
const draft = (year: number, createdAt = SAVED) => ({
  year,
  createdAt: new Date(createdAt),
  picks: [],
});
const asked = (year: number, startedAt = SAVED) => ({ year, startedAt });

describe("draft-undo: what to do about a request to undo", () => {
  it.each([
    ["the suggested year's, alone", [draft(2026)], 2026],
    [
      "the suggested year's, beside the other",
      [draft(2027), draft(2026)],
      2026,
    ],
    ["the other year's, alone", [draft(2027)], 2027],
  ])("deletes the shown draft: %s", (_, stored, year) => {
    expect(planUndo(june, stored, asked(year))).toBe("delete");
  });

  it.each([2025, 2028])(
    "refuses %i, neither current nor next, even with that draft stored",
    (year) => {
      expect(planUndo(june, [draft(year)], asked(year))).toBe(
        "year_not_offered",
      );
    },
  );

  it("refuses a year outside the range of seasons", () => {
    const last = draftYears(new Date("2100-06-15T12:00:00Z"));
    expect(planUndo(last, [], asked(2101))).toBe("year_not_offered");
  });

  it.each([
    ["nothing is stored", []],
    ["only the other year is stored", [draft(2027)]],
  ])("answers gone when %s", (_, stored) => {
    expect(planUndo(june, stored, asked(2026))).toBe("gone");
  });

  it("refuses a stored draft that `/` does not show", () => {
    const stored = [draft(2026), draft(2027)];
    expect(planUndo(june, stored, asked(2027))).toBe("not_shown");
  });

  it("says not_shown before replaced for a hidden year's newer draft", () => {
    const stored = [draft(2026), draft(2027, NEWER)];
    expect(planUndo(june, stored, asked(2027))).toBe("not_shown");
  });

  it.each([NEWER, "2026-06-01T11:59:59.999Z"])(
    "answers replaced when the stored draft was saved at %s",
    (createdAt) => {
      const stored = [draft(2026, createdAt)];
      expect(planUndo(june, stored, asked(2026))).toBe("replaced");
    },
  );

  it("changes what is shown, and so what can be undone, on 1 December", () => {
    const stored = [draft(2026), draft(2027)];
    const before = draftYears(new Date("2026-12-01T02:59:59Z"));
    const after = draftYears(new Date("2026-12-01T03:00:00Z"));
    expect(planUndo(before, stored, asked(2026))).toBe("delete");
    expect(planUndo(after, stored, asked(2026))).toBe("not_shown");
    expect(planUndo(after, stored, asked(2027))).toBe("delete");
  });
});

describe("draft-picks criterion 5: a draft with a pick", () => {
  const picked = (createdAt = SAVED) => ({
    ...draft(2026, createdAt),
    picks: [{ number: 1 }],
  });

  it("is kept", () => {
    expect(planUndo(june, [picked()], asked(2026))).toBe("has_picks");
  });

  it("answers replaced first, when the draft with the pick is newer", () => {
    expect(planUndo(june, [picked(NEWER)], asked(2026))).toBe("replaced");
  });

  it("does not keep the other year's draft without picks", () => {
    const stored = [{ ...picked(), year: 2027 }, draft(2026)];
    expect(planUndo(june, stored, asked(2026))).toBe("delete");
  });
});
