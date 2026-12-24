import { randomInt } from "node:crypto";
import { readAllowedEmails } from "@/lib/config/readAllowedEmails";
import { createSeason, findFriends, findSeasons } from "@/lib/db/seasons";
import { PLAYER_COUNT } from "@/lib/draft/draftRules";
import type { StartResult } from "@/lib/draft/draftState";
import { draftYears, openYears } from "@/lib/draft/draftYears";
import { drawOrder } from "@/lib/draft/drawOrder";
import { friendsIn } from "@/lib/draft/friendsIn";
import { planDraft } from "@/lib/draft/planDraft";
import { logEvent } from "@/lib/logging/logEvent";

function refuse(userId: string, reason: string): StartResult {
  logEvent("warn", "draft_start_refused", { userId, reason });
  return { failed: true };
}

/**
 * Checks the year and the four again, draws the order and saves it. `userId` is
 * the signed-in friend's record. A year that already has its draft is left as
 * it is, with no failure: the screen then shows what is stored.
 */
export async function startDraft(
  userId: string,
  year: number,
): Promise<StartResult> {
  const years = draftYears(new Date());
  const seasons = await findSeasons(openYears(years));
  const started = seasons.map((season) => season.year);
  if (started.includes(year)) return { failed: false };
  if (!planDraft(years, started).startable.includes(year)) {
    return refuse(userId, "year_not_offered");
  }
  const listed = readAllowedEmails() ?? [];
  const friends = friendsIn(listed, await findFriends(listed));
  if (friends.length !== PLAYER_COUNT) return refuse(userId, "friend_missing");
  const playerIds = drawOrder(
    friends.map((friend) => friend.id),
    (bound) => randomInt(bound),
  );
  const seasonId = await createSeason({
    year,
    startedByUserId: userId,
    playerIds,
  });
  if (seasonId) {
    logEvent("info", "draft_started", { userId, seasonId, year });
  }
  return { failed: false };
}
