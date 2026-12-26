// What one sending saves, and what the friend is told about it.
import { normalizePickName } from "@/lib/draft/pickName";

export type NameRow = { name: string; normalizedName: string };

export type AddNamesResult =
  | { problem: "signed_out" | "failed" }
  | {
      problem: null;
      /** How many names this request saved. */
      added: number;
      /** Stored already, or written before in the same text; as cleaned. */
      repeated: string[];
      /** The lines that break the rules of a name, as sent. */
      invalid: string[];
    };

/**
 * One row per normalized name, the first spelling winning, sorted by it: two
 * sendings that insert the same names in one order cannot deadlock.
 */
export function namesToSave(names: string[]): NameRow[] {
  const rows = new Map<string, string>();
  for (const name of names) {
    const normalized = normalizePickName(name);
    if (!rows.has(normalized)) rows.set(normalized, name);
  }
  return [...rows]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([normalizedName, name]) => ({ name, normalizedName }));
}

/**
 * The names that were not saved by this request, in the text's order.
 * `inserted` holds the normalized names of the rows the database took.
 */
export function repeatedNames(names: string[], inserted: string[]): string[] {
  const unmatched = new Set(inserted);
  // The first of each inserted name is the one that counts as added.
  return names.filter((name) => !unmatched.delete(normalizePickName(name)));
}

/** What a removal came to (docs/features/name-removal.md). */
export type RemoveNameResult = { problem: null | "signed_out" | "failed" };
