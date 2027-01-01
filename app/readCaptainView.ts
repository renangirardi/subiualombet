import { findCaptainSeason } from "@/lib/db/captains";
import { findDeaths } from "@/lib/db/deaths";
import { findRoundFacts } from "@/lib/db/extraRounds";
import { findExtraPickTimes } from "@/lib/db/picks";
import { findUnlistedDeaths } from "@/lib/db/unlistedDeaths";
import { overView, type CaptainView, type OverView } from "@/lib/draft/captain";
import { todayOfGame } from "@/lib/draft/death";
import { roundSection } from "@/lib/draft/roundOpening";
import { INITIAL_TURNS } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { readDraftBoard } from "./readDraftState";

/** The offer and the round to cancel, for a player; nothing to add without. */
async function readRoundSection(year: number, createdAt: Date, view: OverView) {
  if (!view.own) return {};
  const facts = await findRoundFacts(year, createdAt);
  const section = facts && roundSection(year, facts, view.deaths, new Date());
  return section ? { roundSection: section } : {};
}

/** The day of each extra name's pick, in a year with extra rounds. */
async function readPickDays(year: number, createdAt: Date, view: OverView) {
  if (!view.extraRounds) return {};
  const times = await findExtraPickTimes(year, createdAt);
  const pickedOn = times.map(({ number, createdAt }) => ({
    number,
    date: todayOfGame(createdAt),
  }));
  return { pickedOn };
}

/**
 * A year's captains as their page shows them to the friend of this address, or
 * "unavailable" when they cannot be read. Call it only after the access check
 * has passed.
 */
export async function readCaptainView(
  year: number,
  email: string,
): Promise<CaptainView | "unavailable"> {
  const board = await readDraftBoard(year, email);
  if (board === "unavailable") return board;
  if (!board) return { kind: "no_draft", year };
  const { startedAt } = board;
  // The lists stay open during an extra round.
  if (board.picks.length < INITIAL_TURNS) {
    return { kind: "not_over", year, startedAt };
  }
  try {
    const season = await findCaptainSeason(year);
    // Deleted by hand since the board was read: its captains cannot be read.
    if (season?.createdAt.toISOString() !== startedAt) {
      logEvent("error", "draft_read_failed", {});
      return "unavailable";
    }
    const captains = season.players.map(({ position, captainPick }) => ({
      position,
      number: captainPick?.number ?? null,
    }));
    const deaths = await findDeaths(year, season.createdAt);
    const unlisted = await findUnlistedDeaths(year, season.createdAt);
    const view = { ...overView(board, captains, deaths), unlisted };
    return {
      ...view,
      ...(await readRoundSection(year, season.createdAt, view)),
      ...(await readPickDays(year, season.createdAt, view)),
    };
  } catch (error) {
    logEvent("error", "draft_read_failed", errorCode(error));
    return "unavailable";
  }
}
