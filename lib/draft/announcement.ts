import { friendAt } from "./describeChange";
import type { Shown } from "./liveBoard";
import { turnPosition } from "./turnPosition";

/** How far a draft's picks have been told to the friend looking. */
export type Told = { startedAt: string | null; picks: number };

/** A pick the announcement lists. The friend may have no name. */
export type ToldPick = { number: number; friend: string; name: string };

/** Everything on the board counts as told. */
export const allTold = (board: Shown): Told => ({
  startedAt: board?.startedAt ?? null,
  picks: board?.picks.length ?? 0,
});

/**
 * What stays told as the board changes, the same object if nothing does.
 * A draft that appears or replaces another is told whole: a draw is not a pick.
 * Picks deleted by hand are forgotten, so that their turns are told again.
 */
export function stillTold(told: Told, board: Shown): Told {
  const now = allTold(board);
  if (told.startedAt !== now.startedAt) return now;
  return told.picks > now.picks ? now : told;
}

export const isOwnPick = (board: Shown, number: number) =>
  turnPosition(number) === board?.ownPosition;

/** The picks by others that are yet to be told, in turn order. */
export function untoldPicks(told: Told, board: Shown): ToldPick[] {
  if (!board || board.startedAt !== told.startedAt) return [];
  return board.picks
    .map((name, index) => ({ number: index + 1, name }))
    .slice(told.picks)
    .filter((pick) => !isOwnPick(board, pick.number))
    .map((pick) => ({
      ...pick,
      friend: friendAt(board, turnPosition(pick.number)),
    }));
}
