import type { BoardView } from "./draftState";
import type { Shown } from "./liveBoard";
import { nextTurn, turnPosition } from "./turnPosition";

/** Whose turn it is, as told to the friend looking. */
export type TurnNews =
  | { kind: "over" }
  | { kind: "yours" }
  | { kind: "starts"; friend: string }
  | { kind: "turnOf"; friend: string };

export type Change =
  | { kind: "picked"; friend: string; name: string; turn: TurnNews }
  | { kind: "picks"; count: number; turn: TurnNews }
  | { kind: "drawn" | "redrawn"; year: number; turn: TurnNews }
  | { kind: "undone"; year: number };

export const friendAt = (board: BoardView, position: number) =>
  board.players.find((player) => player.position === position)?.name ?? "";

export function turnNews(board: BoardView): TurnNews {
  const turn = nextTurn(board.picks.length);
  if (!turn) return { kind: "over" };
  if (board.onTurn) return { kind: "yours" };
  const friend = friendAt(board, turn.position);
  return { kind: board.picks.length === 0 ? "starts" : "turnOf", friend };
}

/** The picks `now` has beyond those of `before`, without the ignored ones. */
function newPicks(
  before: BoardView,
  now: BoardView,
  ignore: (number: number, name: string) => boolean,
) {
  return now.picks
    .map((name, index) => ({ number: index + 1, name }))
    .slice(before.picks.length)
    .filter((pick) => !ignore(pick.number, pick.name));
}

/**
 * What there is to tell between two boards of a year, or null. Corrections,
 * names and photos are not told. `ownSave` says which picks were saved on this
 * very page.
 */
export function describeChange(
  before: Shown,
  now: Shown,
  ownSave: (startedAt: string, number: number, name: string) => boolean,
): Change | null {
  if (!now) return before && { kind: "undone", year: before.year };
  const turn = turnNews(now);
  if (before?.startedAt !== now.startedAt) {
    const kind = before ? "redrawn" : "drawn";
    return { kind, year: now.year, turn };
  }
  const picks = newPicks(before, now, (number, name) =>
    ownSave(now.startedAt, number, name),
  );
  if (picks.length === 0) return null;
  if (picks.length > 1) return { kind: "picks", count: picks.length, turn };
  const [{ number, name }] = picks;
  const friend = friendAt(now, turnPosition(number));
  return { kind: "picked", friend, name, turn };
}
