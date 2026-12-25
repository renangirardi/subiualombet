// "The record" of docs/features/draft-picks.md: how a typed name is cleaned,
// which ones are refused, and which two are the same.
import { describe, expect, it } from "vitest";
import { cleanPickName, normalizePickName } from "./pickName";

const clean = (name: string) => ({ name, problem: null });
const charOf = (hex: string) => String.fromCodePoint(Number.parseInt(hex, 16));

// Written out, so that no list comes from the patterns under test.
const APOSTROPHES = [
  ...["0027", "0060", "00B4", "02B9", "02BB", "02BC", "02BD", "02C8", "02CA"],
  ...["02CB", "02F4", "055A", "2018", "2019", "201A", "201B", "2032", "2035"],
  ...["2039", "203A", "275B", "275C", "A78B", "A78C", "FF07", "FF40"],
  // These become one of the above only once decomposed.
  ...["1FFD", "1FEF", "0374"],
];
// Unicode's dash punctuation, then the modifier minus and the minus sign.
const DASHES = [
  ...["002D", "058A", "05BE", "1400", "1806", "2010", "2011", "2012", "2013"],
  ...["2014", "2015", "2E17", "2E1A", "2E3A", "2E3B", "2E40", "2E5D", "301C"],
  ...["3030", "30A0", "FE31", "FE32", "FE58", "FE63", "FF0D", "10D6E", "10EAD"],
  ...["02D7", "2212"],
];
// Letters to Unicode, yet nothing to the eye: the Hangul fillers.
const FILLERS = ["3164", "FFA0", "115F", "1160"];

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

  it.each(FILLERS)("refuses U+%s alone, a letter nobody sees", (hex) => {
    expect(cleanPickName(charOf(hex))).toStrictEqual({ problem: "no_letter" });
  });

  it.each(FILLERS)("removes U+%s from a name", (hex) => {
    const filler = charOf(hex);
    expect(cleanPickName(`Ana${filler}`)).toStrictEqual(clean("Ana"));
    expect(cleanPickName(`Ana ${filler} Maria`)).toStrictEqual(
      clean("Ana Maria"),
    );
  });

  it.each([
    ["fillers around a decomposed accent", "\u3164 Pele\u115f\u0301 \uffa0"],
    ["other default-ignorable characters", "Pel\u00e9\u034f\ufe0f\u{e0100}"],
  ])("changes nothing when cleaning again, after %s", (_, typed) => {
    const once = cleanPickName(typed);
    expect(once).toStrictEqual(clean("Pel\u00e9"));
    expect(cleanPickName("Pel\u00e9")).toStrictEqual(once);
  });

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

  it.each(APOSTROPHES)("takes U+%s for an apostrophe", (hex) => {
    expect(normalizePickName(`O${charOf(hex)}Neil`)).toBe("o'neil");
  });

  it.each(DASHES)("takes U+%s for a hyphen", (hex) => {
    expect(normalizePickName(`Ana${charOf(hex)}Maria`)).toBe("ana-maria");
  });

  it.each([
    ["P. Silva", "P Silva"],
    ["Łukasz", "Lukasz"],
    ["O'Neil", "ONeil"],
    ["O’Neil", "O Neil"],
    ["Ana-Maria", "Ana Maria"],
    ["Ana Maria", "AnaMaria"],
    ["Elis", "Elís Regina"],
    // Marks of other scripts tell one letter from another.
    ["か", "が"],
    ["क", "कि"],
  ])("tells %j from %j", (one, two) => {
    expect(normalizePickName(one)).not.toBe(normalizePickName(two));
  });
});
