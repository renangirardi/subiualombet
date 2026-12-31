import { findName } from "@/lib/db/names";
import { saveCorrection } from "@/lib/db/picks";
import { findSeasons } from "@/lib/db/seasons";
import type { CorrectionResult } from "@/lib/draft/draftState";
import { normalizePickName } from "@/lib/draft/pickName";
import {
  planCorrection,
  type CorrectionRequest,
  type CorrectionStep,
} from "@/lib/draft/planCorrection";
import { turnPosition } from "@/lib/draft/turnPosition";
import { logEvent } from "@/lib/logging/logEvent";
import { readExtraFacts } from "./readExtraFacts";

export type AskedCorrection = Omit<CorrectionRequest, "email"> & {
  year: number;
};

type Friend = { id: string; email: string };

async function decide(
  friend: Friend,
  asked: AskedCorrection,
): Promise<CorrectionStep> {
  const [season] = await findSeasons([asked.year]);
  const { dead } = await readExtraFacts(asked, season);
  return planCorrection(season, { ...asked, email: friend.email }, dead);
}

/** The answer to a step that saves nothing. */
function answer(
  step: Exclude<CorrectionStep, "save">,
  userId: string,
): CorrectionResult {
  if (step === "saved") return { problem: null };
  if (step === "not_a_player" || step === "not_own_pick") {
    logEvent("warn", "draft_correction_refused", { userId, reason: step });
    return { problem: "failed" };
  }
  if (step === "no_extra_pick") {
    const reason = "bad_request";
    logEvent("warn", "draft_correction_refused", { userId, reason });
    return { problem: "failed" };
  }
  return { problem: step };
}

/**
 * The database did not save: another request may have come first, so decide
 * again from what is stored, whatever the error's code. Throws the save's own
 * error when that would save again, or cannot be decided.
 */
async function afterRefusal(
  friend: Friend,
  asked: AskedCorrection,
  error: unknown,
): Promise<CorrectionResult> {
  const step = await decide(friend, asked).catch(() => "save" as const);
  if (step === "save") throw error;
  return answer(step, friend.id);
}

/**
 * Checks a correction against the stored draft and saves it. `friend` is the
 * signed-in friend's record.
 */
export async function correctPick(
  friend: Friend,
  asked: AskedCorrection,
): Promise<CorrectionResult> {
  const step = await decide(friend, asked);
  if (step !== "save") return answer(step, friend.id);
  const { year, number, name, current } = asked;
  const normalizedName = normalizePickName(name);
  // Any spelling of a registered name will do: the text sent is what is saved.
  if ((await findName(normalizedName)) === null) {
    return { problem: "not_registered" };
  }
  let seasonId: string | null;
  try {
    seasonId = await saveCorrection({
      year,
      createdAt: new Date(asked.startedAt),
      position: turnPosition(number),
      number,
      current,
      name,
      normalizedName,
    });
  } catch (error) {
    return afterRefusal(friend, asked, error);
  }
  if (!seasonId) {
    return afterRefusal(friend, asked, new Error("the pick was not found"));
  }
  const userId = friend.id;
  const saved = { userId, seasonId, year, number };
  logEvent("info", "draft_correction_saved", saved);
  return { problem: null };
}
