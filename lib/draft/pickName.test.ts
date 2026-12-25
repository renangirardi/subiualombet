// "The record" of docs/features/draft-picks.md: how a typed name is cleaned,
// which ones are refused, and which two are the same.
import { describe, expect, it } from "vitest";
import { cleanPickName, normalizePickName } from "./pickName";

const clean = (name: string) => ({ name, problem: null });

describe("draft-picks: the name as it is saved", () => {
  it.each([
    ["spaces at both ends", "  Pelé ", "Pelé"],
    ["a run of white space", "Elis \t\r\n  Regina", "Elis Regina"],
    ["spaces of other kinds", "Elis\u00a0\u3000Regina", "Elis Regina"],
    ["a line break of one character", "Elis\u0085Regina", "Elis Regina"],
    ["control characters", "E\u0000li\u0007s", "Elis"],
    ["invisible format characters", "\ufeffE\u200bli\u202es\u00ad", "Elis"],
    ["a decomposed accent", "Pele\u0301", "Pel\u00e9"],
    ["an accent kept apart by an unseen one", "Pele\u200b\u0301", "Pel\u00e9"],
    ["punctuation and markup", "<b>x</b>, P. Silva!", "<b>x</b>, P. Silva!"],
    ["a number only", "50", "50"],
    ["another alphabet", "Ωμέγα 中村 محمد", "Ωμέγα 中村 محمد"],
  ])("cleans %s", (_, typed, name) => {
    expect(cleanPickName(typed)).toStrictEqual(clean(name));
  });

  it("changes nothing in a clean name", () => {
    const once = cleanPickName("  Pele\u0301 \u200b do\tNascimento ");
    expect(once).toStrictEqual(clean("Pelé do Nascimento"));
    expect(cleanPickName("Pelé do Nascimento")).toStrictEqual(once);
  });

  it.each(["", "   ", "...", "?!-", "\u200b\u0000", "😀"])(
    "refuses %j, with no letter or number",
    (typed) => {
      expect(cleanPickName(typed)).toStrictEqual({ problem: "no_letter" });
    },
  );

  it.each([
    ["80 letters", "a".repeat(80)],
    ["80 code points of two code units each", "𝐀".repeat(80)],
    ["80 once cleaned", `  ${"a".repeat(80)}\u200b  `],
    ["80 once composed", "e\u0301".repeat(80)],
  ])("accepts %s", (_, typed) => {
    expect(cleanPickName(typed).problem).toBeNull();
  });

  it.each([
    ["81 letters", "a".repeat(81)],
    ["81 code points of two code units each", "𝐀".repeat(81)],
  ])("refuses %s", (_, typed) => {
    expect(cleanPickName(typed)).toStrictEqual({ problem: "too_long" });
  });
});

describe("draft-picks criterion 3: the same name", () => {
  it.each(["Pelé", "PELE", "pele", "pElÉ", "Pele\u0301"])(
    "takes %j for Pelé",
    (name) => {
      expect(normalizePickName(name)).toBe("pele");
    },
  );

  it.each([
    ["P. Silva", "P Silva"],
    ["Ana Maria", "AnaMaria"],
    ["Elis", "Elís Regina"],
    // Marks of other scripts tell one letter from another.
    ["か", "が"],
    ["क", "कि"],
  ])("tells %j from %j", (one, two) => {
    expect(normalizePickName(one)).not.toBe(normalizePickName(two));
  });
});
