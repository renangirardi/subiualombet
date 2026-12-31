import { findListPosition } from "@/lib/auth/findListPosition";
import { readAllowedEmails } from "@/lib/config/readAllowedEmails";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import { PLAYER_COUNT } from "@/lib/draft/draftRules";
import type { DraftStart, DraftState } from "@/lib/draft/draftState";
import { draftYears, openYears } from "@/lib/draft/draftYears";
import { friendsIn } from "@/lib/draft/friendsIn";
import { planDraft } from "@/lib/draft/planDraft";
import { nextTurn } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { yearIsOver } from "./readExtraFacts";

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
  const hasPicks = season.picks.length > 0;
  return { year: season.year, startedAt, players, hasPicks };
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

function logReadFailure(error: unknown) {
  logEvent("error", "draft_read_failed", errorCode(error));
  return "unavailable" as const;
}

/** A year's draft as its own page shows it to one friend. */
function toBoard(season: Season, listed: readonly string[], email: string) {
  const { year, startedAt, players } = toOrder(season, listed);
  const extraRounds = season.extraRounds.length;
  // Neither is sent for a year without extra rounds.
  const extra = extraRounds
    ? { extraRounds, extraClosed: yearIsOver(year) }
    : {};
  const turn = nextTurn(season.picks.length, extra);
  // Null for a friend who is not one of this draft's players.
  const ownPosition =
    season.players.find(({ user }) => user.email === email)?.position ?? null;
  const onTurn = turn !== null && turn.position === ownPosition;
  const picks = season.picks.map((pick) => pick.name);
  return { year, startedAt, players, picks, onTurn, ownPosition, ...extra };
}

/**
 * One year's board for the friend of this address, null without a draft, or
 * "unavailable" when it cannot be read. Call it only after the access check has
 * passed.
 */
export async function readDraftBoard(year: number, email: string) {
  try {
    const listed = readAllowedEmails() ?? [];
    const [season] = await findSeasons([year]);
    return season ? toBoard(season, listed, email) : null;
  } catch (error) {
    return logReadFailure(error);
  }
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
    return logReadFailure(error);
  }
}
