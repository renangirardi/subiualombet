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
  order: (DraftId & { players: OrderPlayer[] }) | null;
  start: DraftStart | null;
};

/** The answer to a start. `failed` asks the screen to say so. */
export type StartResult = { failed: boolean };

/**
 * The answer to an undo. `replaced`: that draft was already undone and the year
 * has a newer one. `failed`: it was refused, or the database failed.
 */
export type UndoResult = { problem: "replaced" | "failed" | null };
