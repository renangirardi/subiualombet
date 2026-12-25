// The draft as `/` follows it (docs/features/live-home.md): when it is over,
// what counts as a change, which of two states wins and how a lost answer is
// read again.
import type { DraftId, DraftState, UndoResult } from "./draftState";

/** Only the calendar, or a friend's new name or photo, could still alter it. */
export const isHomeOver = ({ order, start }: DraftState) =>
  start === null && order?.hasPicks === true;

const orderContent = (order: DraftState["order"]) =>
  order && [
    order.year,
    order.startedAt,
    order.hasPicks,
    order.players.map((player) => [
      player.position,
      player.name,
      player.imageUrl,
      player.listPosition,
    ]),
  ];

const startContent = (start: DraftState["start"]) => {
  if (!start) return null;
  return start.kind === "ready" ? start.years : [start.missing, start.names];
};

const content = ({ order, start }: DraftState) =>
  JSON.stringify([orderContent(order), start?.kind, startContent(start)]);

export const sameHome = (one: DraftState, other: DraftState) =>
  content(one) === content(other);

export type HomeAfterPage = {
  value: DraftState;
  /** Whether the page sent with an answer is the one now shown. */
  applied: boolean;
  /** Whether to ask again at once: the two could not be told apart. */
  askAgain: boolean;
};

/**
 * What stays, whole, when the page sent with a server action's answer arrives.
 * `metUpdate`: an update was applied while that call was on its way. A later
 * draft of the year stays, and then one with a pick.
 */
export function homeAfterPage(
  shown: DraftState,
  page: DraftState,
  metUpdate: boolean,
): HomeAfterPage {
  const takePage = { value: page, applied: true, askAgain: false };
  if (!metUpdate) return takePage;
  const keep = { value: shown, applied: false, askAgain: false };
  const mine = shown.order;
  const theirs = page.order;
  if (mine && theirs && mine.year === theirs.year) {
    if (mine.startedAt !== theirs.startedAt) {
      // ISO moments of one format sort as text.
      return theirs.startedAt > mine.startedAt ? takePage : keep;
    }
    if (mine.hasPicks !== theirs.hasPicks) {
      return theirs.hasPicks ? takePage : keep;
    }
  }
  return { ...takePage, askAgain: true };
}

/** Whether a start answered `failed` shows on screen as done. */
export const showsStart = ({ order }: DraftState, year: number) =>
  order?.year === year;

/** What an undo answered `failed` amounts to, by what the screen shows. */
export function readFailedUndo(
  { order }: DraftState,
  asked: DraftId,
): UndoResult["problem"] {
  if (order?.year !== asked.year) return null;
  if (order.startedAt !== asked.startedAt) {
    return order.startedAt > asked.startedAt ? "replaced" : "failed";
  }
  return order.hasPicks ? "picked" : "failed";
}
