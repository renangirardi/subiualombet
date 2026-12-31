// Steps 3 to 8 of "The request" of docs/features/pick-correction.md: what to do
// about a correction, and which rule wins when two apply.
import { describe, expect, it } from "vitest";
import { normalizePickName } from "./pickName";
import { planCorrection } from "./planCorrection";
import type { PickedSeason } from "./planPick";

const STARTED = "2027-01-05T12:00:00.000Z";
const emails = ["caio", "ana", "duda", "bia"].map((n) => `${n}@example.com`);
const [CAIO, ANA, , BIA] = emails;

/** The draft of the order Caio, Ana, Duda, Bia with these first picks. */
const season = (...names: string[]): PickedSeason => ({
  createdAt: new Date(STARTED),
  players: emails.map((email, index) => ({
    position: index + 1,
    user: { email },
  })),
  picks: names.map((name, index) => ({
    number: index + 1,
    name,
    normalizedName: normalizePickName(name),
  })),
});

/** Caio's correction of turn 1, "Pele" to "Edson", unless told otherwise. */
const asked = (over = {}) => ({
  startedAt: STARTED,
  email: CAIO,
  number: 1,
  current: "Pele",
  name: "Edson",
  ...over,
});

const STORED = season("Pele", "Zico");

describe("pick-correction: what to do about a correction", () => {
  it.each([
    ["a new name", asked()],
    ["the same name with an accent", asked({ name: "Pelé" })],
    ["the same name in capitals", asked({ name: "PELE" })],
  ])("saves %s", (_, request) => {
    expect(planCorrection(STORED, request)).toBe("save");
  });

  it("saves the last turn of a finished draft for its owner", () => {
    const full = season(..."ABCDEFGHIJKLMNOPQRST");
    const request = asked({ email: BIA, number: 20, current: "T" });
    expect(planCorrection(full, request)).toBe("save");
  });

  it("is undone without a draft", () => {
    expect(planCorrection(undefined, asked())).toBe("undone");
  });

  it("is undone for a draft saved at another moment, before anything else", () => {
    const request = asked({
      startedAt: "2027-01-05T12:00:00.001Z",
      email: "eva@example.com",
    });
    expect(planCorrection(STORED, request)).toBe("undone");
  });

  it.each([1, 7])(
    "refuses who is not a player before looking at turn %i",
    (number) => {
      const request = asked({ email: "eva@example.com", number, name: "Pele" });
      expect(planCorrection(STORED, request)).toBe("not_a_player");
    },
  );

  it.each([
    ["another friend's pick", { email: ANA }],
    [
      "another friend's pick, sent its saved name",
      { email: ANA, name: "Pele" },
    ],
    ["a turn of one's own with no pick", { number: 8 }],
    ["another friend's turn with no pick", { number: 3 }],
  ])("refuses %s", (_, over) => {
    expect(planCorrection(STORED, asked(over))).toBe("not_own_pick");
  });

  it.each(["Pele", "Gal", ""])(
    "is saved already with exactly this name, whatever the current sent (%j)",
    (current) => {
      const request = asked({ current, name: "Pele" });
      expect(planCorrection(STORED, request)).toBe("saved");
    },
  );

  it.each(["PELE", "Pelé", "Gal", ""])(
    "is changed when the current sent, %j, is not exactly the saved name",
    (current) => {
      expect(planCorrection(STORED, asked({ current }))).toBe("changed");
    },
  );

  it("is changed, not taken, from a stale page", () => {
    const request = asked({ current: "Gal", name: "Zico" });
    expect(planCorrection(STORED, request)).toBe("changed");
  });

  it.each(["Zico", "ZICÓ"])(
    "finds %s taken by another pick of the draft",
    (name) => {
      expect(planCorrection(STORED, asked({ name }))).toBe("name_taken");
    },
  );

  it("throws for a turn outside the draft that has a pick", () => {
    const over = season(
      ...Array.from({ length: 65 }, (_, index) => `Nome ${index + 1}`),
    );
    expect(() => planCorrection(over, asked({ number: 65 }))).toThrow(
      RangeError,
    );
  });
});
