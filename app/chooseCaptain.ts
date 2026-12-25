import { findCaptainSeason, saveCaptain } from "@/lib/db/captains";
import {
  planCaptain,
  type CaptainRequest,
  type CaptainResult,
  type CaptainStep,
} from "@/lib/draft/captain";
import { turnPosition } from "@/lib/draft/turnPosition";
import { logEvent } from "@/lib/logging/logEvent";

export type AskedCaptain = Omit<CaptainRequest, "email"> & { year: number };

type Friend = { id: string; email: string };

async function decide(
  friend: Friend,
  asked: AskedCaptain,
): Promise<CaptainStep> {
  const season = await findCaptainSeason(asked.year);
  return planCaptain(season, { ...asked, email: friend.email });
}

/** The answer to a step that saves nothing. */
function answer(
  step: Exclude<CaptainStep, "save">,
  userId: string,
): CaptainResult {
  if (step === "saved") return { problem: null };
  if (step === "undone" || step === "already_chosen") return { problem: step };
  logEvent("warn", "captain_refused", { userId, reason: step });
  return { problem: "failed" };
}

/**
 * The database did not save: another request may have come first, so decide
 * again from what is stored, whatever the error's code. Throws the save's own
 * error when that would save again, or cannot be decided.
 */
async function afterRefusal(
  friend: Friend,
  asked: AskedCaptain,
  error: unknown,
): Promise<CaptainResult> {
  const step = await decide(friend, asked).catch(() => "save" as const);
  if (step === "save") throw error;
  return answer(step, friend.id);
}

/**
 * Checks a choice of captain against the stored draft and saves it. `friend` is
 * the signed-in friend's record.
 */
export async function chooseCaptain(
  friend: Friend,
  asked: AskedCaptain,
): Promise<CaptainResult> {
  const step = await decide(friend, asked);
  if (step !== "save") return answer(step, friend.id);
  const { year, number } = asked;
  let seasonId: string | null;
  try {
    seasonId = await saveCaptain({
      year,
      createdAt: new Date(asked.startedAt),
      position: turnPosition(number),
      number,
    });
  } catch (error) {
    return afterRefusal(friend, asked, error);
  }
  if (!seasonId) {
    return afterRefusal(friend, asked, new Error("no row was changed"));
  }
  // Never the turn: it would tell the captain to whoever reads the logs.
  logEvent("info", "captain_saved", { userId: friend.id, seasonId, year });
  return { problem: null };
}
