import { findName } from "@/lib/db/names";
import { savePick } from "@/lib/db/picks";
import { findSeasons } from "@/lib/db/seasons";
import type { PickResult } from "@/lib/draft/draftState";
import { normalizePickName } from "@/lib/draft/pickName";
import {
  planPick,
  type PickRequest,
  type PickStep,
} from "@/lib/draft/planPick";
import { turnPosition } from "@/lib/draft/turnPosition";
import { logEvent } from "@/lib/logging/logEvent";
import { readExtraFacts } from "./readExtraFacts";

export type AskedPick = Omit<PickRequest, "email"> & { year: number };

type Friend = { id: string; email: string };

async function decide(friend: Friend, asked: AskedPick): Promise<PickStep> {
  const [season] = await findSeasons([asked.year]);
  const facts = await readExtraFacts(asked, season);
  return planPick(season, { ...asked, email: friend.email }, facts);
}

/** The answer to a step that saves nothing. */
function answer(step: Exclude<PickStep, "save">, userId: string): PickResult {
  if (step === "saved") return { problem: null };
  if (step === "not_a_player" || step === "not_on_turn") {
    logEvent("warn", "draft_pick_refused", { userId, reason: step });
    return { problem: "failed" };
  }
  if (step === "no_round") {
    logEvent("warn", "draft_pick_refused", { userId, reason: "bad_request" });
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
  asked: AskedPick,
  error: unknown,
): Promise<PickResult> {
  const step = await decide(friend, asked).catch(() => "save" as const);
  if (step === "save") throw error;
  return answer(step, friend.id);
}

/**
 * Checks a pick against the stored draft and saves it. `friend` is the signed-in
 * friend's record.
 */
export async function pickDraft(
  friend: Friend,
  asked: AskedPick,
): Promise<PickResult> {
  const step = await decide(friend, asked);
  if (step !== "save") return answer(step, friend.id);
  const { year, number } = asked;
  const normalizedName = normalizePickName(asked.name);
  // The pick keeps its own copy of the registered spelling.
  const name = await findName(normalizedName);
  if (name === null) return { problem: "not_registered" };
  let seasonId: string | null;
  try {
    seasonId = await savePick({
      year,
      createdAt: new Date(asked.startedAt),
      position: turnPosition(number),
      number,
      name,
      normalizedName,
    });
  } catch (error) {
    return afterRefusal(friend, asked, error);
  }
  if (!seasonId) {
    return afterRefusal(friend, asked, new Error("the draft was not found"));
  }
  const userId = friend.id;
  logEvent("info", "draft_pick_saved", { userId, seasonId, year, number });
  return { problem: null };
}
