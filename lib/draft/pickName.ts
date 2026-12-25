export const PICK_NAME_MAX = 80;

// Control and invisible format characters. Those that are also white space, such
// as a tab or a line break, stay and become a space.
const UNSEEN = /(?!\p{White_Space})[\p{Cc}\p{Cf}]/gu;
const SPACES = /\p{White_Space}+/gu;
const EDGE_SPACE = /^ | $/g;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
// The combining accents of Latin, Greek and Cyrillic letters. The marks of other
// scripts tell one letter from another, so they stay.
const ACCENTS = /[\u0300-\u036f]/g;

export type PickName =
  { name: string; problem: null } | { problem: "no_letter" | "too_long" };

/**
 * The typed text as a pick's name is saved: NFC, single spaces, nothing unseen
 * and no space at either end. It must then hold a letter or number and have at
 * most 80 code points. Cleaning a clean name changes nothing.
 */
export function cleanPickName(typed: string): PickName {
  const name = typed
    .replace(UNSEEN, "")
    // After the removal, which may bring a letter and its accent together.
    .normalize("NFC")
    .replace(SPACES, " ")
    .replace(EDGE_SPACE, "");
  if (!LETTER_OR_NUMBER.test(name)) return { problem: "no_letter" };
  if ([...name].length > PICK_NAME_MAX) return { problem: "too_long" };
  return { name, problem: null };
}

/** Lower case without accents, of a clean name: two picks may not share it. */
export function normalizePickName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(ACCENTS, "")
    .normalize("NFC");
}
