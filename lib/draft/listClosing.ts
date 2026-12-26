// What closes the open list of names (docs/features/pick-from-list.md, "What
// happens around the open list").
import type { PickResult } from "./draftState";

/** The turn the list was opened for. */
export type ListedTurn = { year: number; startedAt: string; number: number };

/** What a page that changes by itself shows. */
export type ShownTurn = {
  /** Null for a page with no draft. */
  startedAt: string | null;
  picked: number;
  onTurn: boolean;
};

/**
 * Null while the list stays; else what to tell as it closes, if anything. Only
 * the friend on turn has it, so only a change of turn, draft or friend ends it.
 */
export function listClosing(
  listed: ListedTurn,
  shown: ShownTurn,
): { problem: PickResult["problem"] } | null {
  if (shown.startedAt === null) return { problem: null };
  if (shown.startedAt !== listed.startedAt) return { problem: "undone" };
  if (shown.picked >= listed.number) return { problem: "turn_over" };
  return shown.onTurn ? null : { problem: null };
}
