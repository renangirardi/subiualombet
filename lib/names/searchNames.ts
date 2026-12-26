// The registered names as the draft searches them, and what the search text
// offers to register (docs/features/pick-from-list.md).
import {
  cleanPickName,
  normalizePickName,
  tidyPickName,
} from "@/lib/draft/pickName";

/** A name with its form for comparing, made once and not at each key. */
export type IndexedName = { name: string; normalized: string };

export const indexNames = (names: string[]): IndexedName[] =>
  names.map((name) => ({ name, normalized: normalizePickName(name) }));

/** The words of the search text; none when there is nothing to search for. */
export function searchWords(text: string): string[] {
  const tidy = tidyPickName(text);
  return tidy ? normalizePickName(tidy).split(" ") : [];
}

/** The names that have every word, in any part and order; all with none. */
export function searchNames(
  names: IndexedName[],
  words: string[],
): IndexedName[] {
  if (words.length === 0) return names;
  return names.filter(({ normalized }) =>
    words.every((word) => normalized.includes(word)),
  );
}

export type Offer =
  | { kind: "register"; name: string }
  | { kind: "too_long" | "name_taken" }
  /** For a correction: the saved name, spelled another way than the list's. */
  | { kind: "spelling"; name: string; listed: string }
  | null;

/**
 * What this text offers beside the names found: registering it, or why it
 * cannot be. `registered` and `picked` hold normalized names.
 */
export function offerFor(
  text: string,
  registered: ReadonlySet<string>,
  picked: ReadonlySet<string>,
): Offer {
  const cleaned = cleanPickName(text);
  if (cleaned.problem === "no_letter") return null;
  const normalized = normalizePickName(tidyPickName(text));
  if (registered.has(normalized)) return null;
  if (cleaned.problem !== null) return { kind: cleaned.problem };
  if (picked.has(normalized)) return { kind: "name_taken" };
  return { kind: "register", name: cleaned.name };
}

/**
 * The same for the correction of `saved` (docs/features/correction-from-list.md,
 * "What the text offers"). `picked` holds the draft's other picks.
 */
export function offerForCorrection(
  text: string,
  names: IndexedName[],
  registered: ReadonlySet<string>,
  picked: ReadonlySet<string>,
  saved: string,
): Offer {
  const cleaned = cleanPickName(text);
  if (cleaned.problem !== null) return offerFor(text, registered, picked);
  const { name } = cleaned;
  if (name === saved) return null;
  const offer = offerFor(text, registered, picked);
  const normalized = normalizePickName(name);
  if (offer || normalized !== normalizePickName(saved)) return offer;
  const listed = names.find((each) => each.normalized === normalized)?.name;
  if (listed === undefined || listed === name) return null;
  return { kind: "spelling", name, listed };
}
