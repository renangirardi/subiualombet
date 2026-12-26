// docs/features/pick-from-list.md, "The search" and "Registering from the
// search".
import { describe, expect, it } from "vitest";
import { indexNames, offerFor, searchNames, searchWords } from "./searchNames";

const REGISTERED = ["Elis Regina", "Pelé", "Zé da Silva"];
const names = indexNames(REGISTERED);
const found = (text: string) =>
  searchNames(names, searchWords(text)).map((each) => each.name);

describe("pick-from-list criterion 1: the examples of the search", () => {
  it.each<[string, string[]]>([
    ["SILVA", ["Zé da Silva"]],
    [" ze  da", ["Zé da Silva"]],
    ["ze silva", ["Zé da Silva"]],
    ["silva ze", ["Zé da Silva"]],
    ["el", ["Elis Regina", "Pelé"]],
    ["ze regina", []],
  ])("finds for %j only the names with every word", (text, expected) => {
    expect(found(text)).toEqual(expected);
  });

  it.each(["", "   ", "\u200b\u0007"])(
    "shows every name in the order given with nothing left of %j",
    (text) => {
      expect(found(text)).toEqual(REGISTERED);
    },
  );

  it.each([
    ["an invisible character inside a word", "Sil\u200bva", "Zé da Silva"],
    ["an accent typed apart", "Pele\u0301", "Pelé"],
  ])("ignores %s", (_, text, name) => {
    expect(found(text)).toEqual([name]);
  });

  it.each([
    ["apostrophe", "o'neil", "O’Neil"],
    ["hyphen", "jean-luc", "Jean–Luc"],
  ])("ignores the kind of %s", (_, text, name) => {
    const listed = indexNames(["Gal", name]);
    expect(searchNames(listed, searchWords(text))).toEqual([listed[1]]);
  });
});

const registered = new Set(names.map((each) => each.normalized));
const picked = new Set(["pele", "gal"]);
const offer = (text: string) => offerFor(text, registered, picked);

describe("pick-from-list criterion 4: what the search text offers", () => {
  it.each(["", "   ", "...", "\u200b"])("offers nothing for %j", (text) => {
    expect(offer(text)).toBeNull();
  });

  it.each(["Pelé", "PELE", "  elis   regina "])(
    "offers nothing for the registered name %j, picked or not",
    (text) => {
      expect(offer(text)).toBeNull();
    },
  );

  it.each(["a".repeat(81), "𝐀".repeat(81)])(
    "says a text of 81 characters is too long",
    (text) => {
      expect(offer(text)).toEqual({ kind: "too_long" });
    },
  );

  it("says a name picked and not registered is taken", () => {
    expect(offer(" GAL ")).toEqual({ kind: "name_taken" });
  });

  it.each([
    ["a new name, cleaned", "  Gal   Costa ", "Gal Costa"],
    ["a part of longer names", "Elis", "Elis"],
    ["a name with a comma, kept whole", "Silva, Zé", "Silva, Zé"],
    ["80 characters", "𝐀".repeat(80), "𝐀".repeat(80)],
  ])("offers to register %s", (_, text, name) => {
    expect(offer(text)).toEqual({ kind: "register", name });
  });
});
