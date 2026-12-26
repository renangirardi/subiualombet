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
