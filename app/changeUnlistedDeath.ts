import {
  deleteUnlistedDeath,
  findUnlistedSeason,
  saveUnlistedDeath,
} from "@/lib/db/unlistedDeaths";
import { todayOfGame } from "@/lib/draft/death";
import { normalizePickName } from "@/lib/draft/pickName";
import {
  planUnlisted,
  type UnlistedRequest,
  type UnlistedResult,
  type UnlistedStep,
} from "@/lib/draft/unlistedDeath";
import { logEvent } from "@/lib/logging/logEvent";

type Change = {
  action: "record" | "undo";
  /** The signed-in friend's record. */
  userId: string;
  asked: UnlistedRequest;
};

async function decide({ action, asked }: Change): Promise<UnlistedStep> {
  const name = normalizePickName(asked.name);
  const season = await findUnlistedSeason(asked.year, name);
  return planUnlisted(action, season, asked, todayOfGame(new Date()));
}

/** The answer to a step that writes nothing. */
function answer(
  step: Exclude<UnlistedStep, "write">,
  { action, userId }: Change,
): UnlistedResult {
  if (step === "done") return { problem: null };
  if (step === "not_over" || step === "bad_date") {
    const reason = step;
    logEvent("warn", "unlisted_death_refused", { userId, action, reason });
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
): Promise<UnlistedResult> {
  const step = await decide(change).catch(() => "write" as const);
  if (step === "write") throw error;
  return answer(step, change);
}

function write({ action, userId, asked }: Change) {
  const { year, name, date } = asked;
  const createdAt = new Date(asked.startedAt);
  const normalizedName = normalizePickName(name);
  const death = { year, createdAt, normalizedName, date };
  return action === "record"
    ? saveUnlistedDeath({ ...death, name, userId })
    : deleteUnlistedDeath(death);
}

/**
 * Checks a request to record or to undo a death of someone in no list against
 * what is stored, and carries it out.
 */
export async function changeUnlistedDeath(
  change: Change,
): Promise<UnlistedResult> {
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
  const { year, date } = asked;
  const done = action === "record" ? "recorded" : "removed";
  // Never the name.
  const fields = { userId, seasonId, year, date };
  logEvent("info", `unlisted_death_${done}`, fields);
  return { problem: null };
}
