import { deleteSeason, findSeasons } from "@/lib/db/seasons";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { draftYears, openYears } from "@/lib/draft/draftYears";
import { planUndo } from "@/lib/draft/planUndo";
import { logEvent } from "@/lib/logging/logEvent";

function refusePicked(userId: string): UndoResult {
  logEvent("warn", "draft_undo_refused", { userId, reason: "has_picks" });
  return { problem: "picked" };
}

/** Whether that very draft has a pick now; false when that cannot be read. */
async function hasPick({ year, startedAt }: DraftId): Promise<boolean> {
  try {
    const [left] = await findSeasons([year]);
    return left?.createdAt.toISOString() === startedAt && left.picks.length > 0;
  } catch {
    // The deletion's own error is the one to log.
    return false;
  }
}

/**
 * Checks the draft again and deletes it with its players. `userId` is the
 * signed-in friend's record. A draft already gone or replaced is not logged.
 */
export async function undoDraft(
  userId: string,
  asked: DraftId,
): Promise<UndoResult> {
  const { year } = asked;
  const years = draftYears(new Date());
  const step = planUndo(years, await findSeasons(openYears(years)), asked);
  if (step === "gone") return { problem: null };
  if (step === "replaced") return { problem: "replaced" };
  if (step === "has_picks") return refusePicked(userId);
  if (step !== "delete") {
    logEvent("warn", "draft_undo_refused", { userId, reason: step });
    return { problem: "failed" };
  }
  let seasonId: string | null;
  try {
    seasonId = await deleteSeason(year, new Date(asked.startedAt));
  } catch (error) {
    // A pick saved meanwhile blocks the deletion.
    if (await hasPick(asked)) return refusePicked(userId);
    throw error;
  }
  if (seasonId) {
    logEvent("info", "draft_undone", { userId, seasonId, year });
    return { problem: null };
  }
  // Another request came first: look at what it left.
  const left = await findSeasons([year]);
  return { problem: left.length > 0 ? "replaced" : null };
}
