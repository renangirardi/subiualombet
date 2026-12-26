export const PICK_NAME_MAX = 80;

// Control and invisible characters, the letters that look empty included, such as
// the Hangul filler. Those that are also white space, such as a tab or a line
// break, stay and become a space.
const UNSEEN =
  /(?!\p{White_Space})[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;
const SPACES = /\p{White_Space}+/gu;
const EDGE_SPACE = /^ | $/g;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
// The combining accents of Latin, Greek and Cyrillic letters. The marks of other
// scripts tell one letter from another, so they stay.
const ACCENTS = /[\u0300-\u036f]/g;
// What phones and computers type for an apostrophe or a single quote: the
// straight, curly, low and angle quotes, primes, modifier letters, the Armenian
// apostrophe, saltillo, the backtick, the acute accent and the full-width forms.
const APOSTROPHES =
  /['`\u00b4\u02b9\u02bb-\u02bd\u02c8\u02ca\u02cb\u02f4\u055a\u2018-\u201b\u2032\u2035\u2039\u203a\u275b\u275c\ua78b\ua78c\uff07\uff40]/g;
// Every hyphen and dash, the modifier minus and the minus sign.
const DASHES = /[\p{Pd}\u02d7\u2212]/gu;

export type PickName =
  { name: string; problem: null } | { problem: "no_letter" | "too_long" };

/**
 * The typed text with nothing unseen, in NFC, with single spaces and none at
 * either end. It may be empty, too long or without a letter.
 */
export function tidyPickName(typed: string): string {
  return (
    typed
      .replace(UNSEEN, "")
      // After the removal, which may bring a letter and its accent together.
      .normalize("NFC")
      .replace(SPACES, " ")
      .replace(EDGE_SPACE, "")
  );
}

/**
 * The typed text as a pick's name is saved: tidied, with a letter or number and
 * at most 80 code points. Cleaning a clean name changes nothing.
 */
export function cleanPickName(typed: string): PickName {
  const name = tidyPickName(typed);
  if (!LETTER_OR_NUMBER.test(name)) return { problem: "no_letter" };
  if ([...name].length > PICK_NAME_MAX) return { problem: "too_long" };
  return { name, problem: null };
}

/**
 * A clean name in lower case, without accents, with one kind of apostrophe and
 * one of hyphen: two picks may not share it.
 */
export function normalizePickName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(ACCENTS, "")
      // After NFD, which turns some signs, such as the Greek oxia, into these.
      .replace(APOSTROPHES, "'")
      .replace(DASHES, "-")
      .normalize("NFC")
  );
}
