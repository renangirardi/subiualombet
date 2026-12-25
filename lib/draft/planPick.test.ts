// Steps 3 to 8 of "The request" of docs/features/draft-picks.md: what to do
// about a pick, and which rule wins when two apply.
import { describe, expect, it } from "vitest";
import { planPick, type PickedSeason } from "./planPick";

const STARTED = "2027-01-05T12:00:00.000Z";
const emails = ["caio", "ana", "duda", "bia"].map((n) => `${n}@example.com`);
const [CAIO, ANA, DUDA, BIA] = emails;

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
    normalizedName: name.toLowerCase(),
  })),
});

const asked = (email: string, number: number, name = "Gal") => ({
  startedAt: STARTED,
  email,
  number,
  name,
});

describe("draft-picks: what to do about a pick", () => {
  it.each([
    ["the first turn's owner", season(), asked(CAIO, 1)],
    ["the last of a round, again", season("A", "B", "C", "D"), asked(BIA, 5)],
    ["the last turn", season(..."ABCDEFGHIJKLMNOPQRS"), asked(BIA, 20)],
  ])("saves for %s", (_, stored, request) => {
    expect(planPick(stored, request)).toBe("save");
  });

  it("is undone without a draft, or with one saved at another moment", () => {
    expect(planPick(undefined, asked(CAIO, 1))).toBe("undone");
    const later = { ...asked("eva@example.com", 9), startedAt: `${STARTED}x` };
    expect(planPick(season("Pelé"), later)).toBe("undone");
  });

  it("refuses someone who is not a player, before looking at the turn", () => {
    for (const number of [1, 2, 9]) {
      expect(planPick(season("Pelé"), asked("eva@example.com", number))).toBe(
        "not_a_player",
      );
    }
  });

  it("is saved already for the owner of the turn with the very same name", () => {
    expect(planPick(season("Pelé"), asked(CAIO, 1, "Pelé"))).toBe("saved");
  });

  it.each([
    ["the owner with another name", asked(CAIO, 1, "Gal")],
    ["the owner with other letters", asked(CAIO, 1, "PELÉ")],
    ["another friend with the same name", asked(ANA, 1, "Pelé")],
    ["a turn that is not next", asked(DUDA, 3)],
    ["a turn not next, from who is not on turn", asked(BIA, 20)],
  ])("is over for %s", (_, request) => {
    expect(planPick(season("Pelé"), request)).toBe("turn_over");
  });

  it("is over for any turn once twenty are saved", () => {
    const full = season(..."ABCDEFGHIJKLMNOPQRST");
    expect(planPick(full, asked(BIA, 20, "Z"))).toBe("turn_over");
  });

  it("refuses another friend's turn, even with a taken name", () => {
    expect(planPick(season("Pelé"), asked(DUDA, 2, "Pelé"))).toBe(
      "not_on_turn",
    );
  });

  it("finds the name taken whatever its case and accents", () => {
    expect(planPick(season("pele"), asked(ANA, 2, "PELÉ"))).toBe("name_taken");
  });
});
