import { findListPosition } from "@/lib/auth/findListPosition";
import { readAllowedEmails } from "@/lib/config/readAllowedEmails";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import { PLAYER_COUNT } from "@/lib/draft/draftRules";
import type { DraftStart, DraftState } from "@/lib/draft/draftState";
import { draftYears, openYears } from "@/lib/draft/draftYears";
import { friendsIn } from "@/lib/draft/friendsIn";
import { planDraft } from "@/lib/draft/planDraft";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";

type Season = Awaited<ReturnType<typeof findSeasons>>[number];

function toOrder(season: Season, listed: readonly string[]) {
  const players = season.players.map(({ position, user }) => ({
    position,
    name: user.name,
    imageUrl: user.imageUrl,
    listPosition: listed.includes(user.email)
      ? findListPosition(user.email)
      : null,
  }));
  const startedAt = season.createdAt.toISOString();
  return { year: season.year, startedAt, players };
}

async function toStart(
  years: number[],
  listed: readonly string[],
): Promise<DraftStart | null> {
  if (years.length === 0) return null;
  const friends = friendsIn(listed, await findFriends(listed));
  if (friends.length === PLAYER_COUNT) return { kind: "ready", years };
  const names = friends.map((friend) => friend.name);
  return { kind: "waiting", names, missing: PLAYER_COUNT - names.length };
}

/**
 * The draft as `/` shows it now, or "unavailable" when it cannot be read. Call
 * it only after the access check has passed.
 */
export async function readDraftState(): Promise<DraftState | "unavailable"> {
  try {
    const listed = readAllowedEmails() ?? [];
    const years = draftYears(new Date());
    const seasons = await findSeasons(openYears(years));
    const plan = planDraft(
      years,
      seasons.map((season) => season.year),
    );
    const shown = seasons.find((season) => season.year === plan.shownYear);
    return {
      order: shown ? toOrder(shown, listed) : null,
      start: await toStart(plan.startable, listed),
    };
  } catch (error) {
    logEvent("error", "draft_read_failed", errorCode(error));
    return "unavailable";
  }
}
