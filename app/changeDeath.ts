import { deleteDeath, findDeathSeason, saveDeath } from "@/lib/db/deaths";
import { findExtraPickTime } from "@/lib/db/picks";
import {
  planDeath,
  todayOfGame,
  type DeathAction,
  type DeathRequest,
  type DeathResult,
  type DeathStep,
} from "@/lib/draft/death";
import { INITIAL_TURNS } from "@/lib/draft/turnPosition";
import { logEvent } from "@/lib/logging/logEvent";

type Change = {
  action: DeathAction;
  /** The signed-in friend's record. */
  userId: string;
  asked: DeathRequest;
};

/** The day of an extra name's pick; null without one, and up to turn 20. */
async function pickDay(
  { year, number }: DeathRequest,
  season: { createdAt: Date } | null,
) {
  if (number <= INITIAL_TURNS || !season) return null;
  const at = await findExtraPickTime(year, season.createdAt, number);
  return at && todayOfGame(at);
}

async function decide({ action, asked }: Change): Promise<DeathStep> {
  const season = await findDeathSeason(asked.year, asked.number);
  const pickedOn = await pickDay(asked, season);
  const today = todayOfGame(new Date());
  return planDeath(action, season, asked, today, pickedOn);
}

/** The answer to a step that writes nothing. */
function answer(
  step: Exclude<DeathStep, "write">,
  { action, userId }: Change,
): DeathResult {
  if (step === "done") return { problem: null };
  const absent = step === "no_extra_pick";
  if (step === "not_over" || step === "bad_date" || absent) {
    const reason = absent ? "bad_request" : step;
    logEvent("warn", "death_refused", { userId, action, reason });
    return { problem: "failed" };
  }
  return { problem: step };
}

/**
 * The database did not write: another request may have come first, so decide
 * again from what is stored, whatever the error's code. Throws the write's own
 * error when that would write again, or cannot be decided.
 */
async function afterRefusal(
  change: Change,
  error: unknown,
): Promise<DeathResult> {
  const step = await decide(change).catch(() => "write" as const);
  if (step === "write") throw error;
  return answer(step, change);
}

function write({ action, userId, asked }: Change) {
  const { year, number, date } = asked;
  const createdAt = new Date(asked.startedAt);
  const death = { year, createdAt, number, date };
  return action === "record"
    ? saveDeath({ ...death, userId })
    : deleteDeath(death);
}

/**
 * Checks a request to record or to undo a death against what is stored, and
 * carries it out.
 */
export async function changeDeath(change: Change): Promise<DeathResult> {
  const step = await decide(change);
  if (step !== "write") return answer(step, change);
  let seasonId: string | null;
  try {
    seasonId = await write(change);
  } catch (error) {
    return afterRefusal(change, error);
  }
  if (!seasonId) {
    return afterRefusal(change, new Error("no row was changed"));
  }
  const { action, userId, asked } = change;
  const { year, number, date } = asked;
  const event = action === "record" ? "death_recorded" : "death_removed";
  logEvent("info", event, { userId, seasonId, year, number, date });
  return { problem: null };
}
