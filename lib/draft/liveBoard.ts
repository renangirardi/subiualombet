import type { BoardView } from "./draftState";
import { nextTurn } from "./turnPosition";

/** A year's board, or null while the year has no draft. */
export type Shown = BoardView | null;

/** Whether no turn is pending. A year without a draft is not over. */
export const isOver = (board: Shown) =>
  !!board && nextTurn(board.picks.length, board) === null;

const content = (board: Shown) =>
  board &&
  JSON.stringify([
    board.year,
    board.startedAt,
    board.players.map((player) => [
      player.position,
      player.name,
      player.imageUrl,
      player.listPosition,
    ]),
    board.picks,
    board.onTurn,
    board.ownPosition,
    board.extraRounds,
    board.extraClosed,
  ]);

/**
 * Whether the two show the same: draft, picks, names, photos, place and extra
 * rounds.
 */
export const sameBoard = (one: Shown, other: Shown) =>
  content(one) === content(other);

/** Whether the board on screen has this name in this turn of this draft. */
export function showsPick(
  board: Shown,
  pick: { startedAt: string; number: number; name: string },
): boolean {
  return (
    board?.startedAt === pick.startedAt &&
    board.picks[pick.number - 1] === pick.name
  );
}

export type AfterPage = {
  board: Shown;
  /** Whether the page sent with an answer is the one now shown. */
  applied: boolean;
  /** Whether to ask again at once: the two could not be told apart. */
  askAgain: boolean;
};

/**
 * What stays when the page sent with a server action's answer arrives.
 * `metUpdate`: an update was applied while that call was on its way, so `shown`
 * may be newer than `page`. A later draft stays, and then more picks, so that a
 * pick never disappears once shown.
 */
export function boardAfterPage(
  shown: Shown,
  page: Shown,
  metUpdate: boolean,
): AfterPage {
  const takePage = { board: page, applied: true, askAgain: false };
  if (!metUpdate) return takePage;
  const keep = { board: shown, applied: false, askAgain: false };
  if (shown && page) {
    if (shown.startedAt !== page.startedAt) {
      // ISO moments of one format sort as text.
      return page.startedAt > shown.startedAt ? takePage : keep;
    }
    if (shown.picks.length !== page.picks.length) {
      return page.picks.length > shown.picks.length ? takePage : keep;
    }
  }
  return { ...takePage, askAgain: true };
}
