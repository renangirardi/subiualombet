import { findCaptainSeason } from "@/lib/db/captains";
import { findDeaths } from "@/lib/db/deaths";
import { findUnlistedDeaths } from "@/lib/db/unlistedDeaths";
import { overView, type CaptainView } from "@/lib/draft/captain";
import { nextTurn } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { readDraftBoard } from "./readDraftState";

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
  if (nextTurn(board.picks.length)) {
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
    return { ...overView(board, captains, deaths), unlisted };
  } catch (error) {
    logEvent("error", "draft_read_failed", errorCode(error));
    return "unavailable";
  }
}
