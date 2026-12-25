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

export type DraftState = {
  order: { year: number; players: OrderPlayer[] } | null;
  start: DraftStart | null;
};

/** The answer to a start. `failed` asks the screen to say so. */
export type StartResult = { failed: boolean };
