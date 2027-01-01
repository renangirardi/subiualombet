import type { ExtraRounds } from "./turnPosition";

// What the screen is told about the draft. It holds no email and no record id:
// all of it may reach the browser.

export type OrderPlayer = {
  position: number;
  name: string;
  imageUrl: string | null;
  /** Place in the list of friends, or null for someone no longer on it. */
  listPosition: number | null;
};

export type DraftStart =
  | { kind: "waiting"; names: string[]; missing: number }
  | { kind: "ready"; years: number[] };

/**
 * Tells one draft from another: a year can lose its draft and get a new one.
 * `startedAt` is when it was saved, in ISO format with milliseconds.
 */
export type DraftId = { year: number; startedAt: string };

export type DraftState = {
  /** With `hasPicks`, the draft can no longer be undone. */
  order: (DraftId & { players: OrderPlayer[]; hasPicks: boolean }) | null;
  start: DraftStart | null;
};

/** The answer to a start. `failed` asks the screen to say so. */
export type StartResult = { failed: boolean };

/**
 * The answer to an undo. `replaced`: that draft was already undone and the year
 * has a newer one. `picked`: the draft has a pick. `failed`: it was refused, or
 * the database failed.
 */
export type UndoResult = { problem: "replaced" | "picked" | "failed" | null };

/**
 * The answer to a pick; null when it is saved, now or by an earlier copy of the
 * request. `undone`: that draft is gone. `turn_over`: the turn has passed.
 * `not_registered`: the name is not in the list of registered names. For an
 * extra round only, `already_dead`: the name is among the deaths outside the
 * lists; `round_closed`: the year is over, or the round was cancelled.
 */
export type PickResult = {
  problem:
    | "name_taken"
    | "not_registered"
    | "turn_over"
    | "undone"
    | "already_dead"
    | "round_closed"
    | "failed"
    | null;
};

/**
 * The answer to a correction of a pick's name; null when it is saved, now or by
 * an earlier copy of the request. `changed`: the pick no longer has the name the
 * friend saw. `undone`: that draft is gone. `not_registered`: no registered name
 * is the new one in any spelling. `already_dead`: in an extra round, the new
 * name is among the deaths outside the lists.
 */
export type CorrectionResult = {
  problem:
    | "name_taken"
    | "changed"
    | "not_registered"
    | "undone"
    | "already_dead"
    | "failed"
    | null;
};

/** A year's draft as its own page shows it to one friend. */
export type BoardView = DraftId &
  ExtraRounds & {
    players: OrderPlayer[];
    /** The saved names, in turn order. */
    picks: string[];
    onTurn: boolean;
    /** Null for who is not one of the four players. */
    ownPosition: number | null;
  };
