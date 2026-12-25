import type { DraftId } from "./draftState";
import { openYears, type DraftYears } from "./draftYears";
import { planDraft } from "./planDraft";

export type UndoStep =
  /** Neither the current year nor the next. */
  | "year_not_offered"
  /** The year has no draft: there is nothing left to undo. */
  | "gone"
  /** The year has a draft, but `/` shows another one now. */
  | "not_shown"
  /** The year's draft is newer than the one asked about. */
  | "replaced"
  /** The draft has a pick, so it stays. */
  | "has_picks"
  | "delete";

/**
 * What to do about a request to undo a draft. `stored` holds the drafts of the
 * current and next years.
 */
export function planUndo(
  years: DraftYears,
  stored: readonly {
    year: number;
    createdAt: Date;
    picks: readonly unknown[];
  }[],
  asked: DraftId,
): UndoStep {
  if (!openYears(years).includes(asked.year)) return "year_not_offered";
  const draft = stored.find((each) => each.year === asked.year);
  if (!draft) return "gone";
  const { shownYear } = planDraft(
    years,
    stored.map((each) => each.year),
  );
  if (shownYear !== asked.year) return "not_shown";
  if (draft.createdAt.toISOString() !== asked.startedAt) return "replaced";
  return draft.picks.length > 0 ? "has_picks" : "delete";
}
