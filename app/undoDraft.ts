import { deleteSeason, findSeasons } from "@/lib/db/seasons";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { draftYears, openYears } from "@/lib/draft/draftYears";
import { planUndo } from "@/lib/draft/planUndo";
import { logEvent } from "@/lib/logging/logEvent";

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
  if (step !== "delete") {
    logEvent("warn", "draft_undo_refused", { userId, reason: step });
    return { problem: "failed" };
  }
  const seasonId = await deleteSeason(year, new Date(asked.startedAt));
  if (seasonId) {
    logEvent("info", "draft_undone", { userId, seasonId, year });
    return { problem: null };
  }
  // Another request came first: look at what it left.
  const left = await findSeasons([year]);
  return { problem: left.length > 0 ? "replaced" : null };
}
