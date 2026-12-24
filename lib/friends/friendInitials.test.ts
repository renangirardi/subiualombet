// Criterion 2 of docs/features/friend-avatar.md: initials from a friend's name.
import { describe, expect, it } from "vitest";
import { friendInitials } from "./friendInitials";

describe("friend-avatar criterion 2: initials", () => {
  // The Brief's table, row by row. An empty result is what draws the ghost.
  it.each([
    ["Ana", "A"],
    ["Ana Souza", "AS"],
    ["João da Silva", "JS"],
    ["érica", "É"],
    ["  caio   melo  ", "CM"],
    ["🎃 Ana Souza 👻", "AS"],
    ["(Bia) Lima", "BL"],
    ["Ana-Maria Souza", "AS"],
    ["", ""],
    ["   ", ""],
    ["👻", ""],
    ["...", ""],
  ])("of %j are %j", (name, initials) => {
    expect(friendInitials(name)).toBe(initials);
  });

  // Written with escapes, so that no editor can join the two code points.
  it.each([
    ["one word", "e\u0301rica", "E\u0301"],
    ["both ends", "e\u0301rica a\u0302ngelo", "E\u0301A\u0302"],
    ["two accents on a letter", "e\u0302\u0301 Lima", "E\u0302\u0301L"],
  ])("keeps a separate accent with its letter: %s", (_, name, initials) => {
    expect(friendInitials(name)).toBe(initials);
  });

  it.each([
    ["a digit starts a word", "7 Lima", "7L"],
    ["another alphabet, upper-cased", "иван петров", "ИП"],
    ["a script without case", "محمد", "م"],
    ["a letter outside the basic plane", "𝒜na", "𝒜"],
    ["a last word with no letter or digit", "Ana Souza ...", "AS"],
    ["only one word with a letter", "👻 Ana 👻", "A"],
    ["a tab and a line break between words", "Ana\t\nSouza", "AS"],
  ])("handles %s", (_, name, initials) => {
    expect(friendInitials(name)).toBe(initials);
  });
});
