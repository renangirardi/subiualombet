import { normalizePickName } from "./pickName";
import {
  INITIAL_TURNS,
  nextTurn,
  roundOfTurn,
  turnPosition,
} from "./turnPosition";

export type PickStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_a_player"
  /**
   * A turn above 20 of a round that the year does not have, asked by another
   * than its owner or before pick 20.
   */
  | "no_round"
  /** This friend already saved this name for this turn. */
  | "saved"
  /** That turn has another pick, or is not the next one. */
  | "turn_over"
  | "round_closed"
  | "not_on_turn"
  | "name_taken"
  | "already_dead"
  | "save";

export type PickRequest = {
  startedAt: string;
  number: number;
  /** As cleaned by cleanPickName. */
  name: string;
  /** The signed-in friend's address. */
  email: string;
};

export type PickedSeason = {
  createdAt: Date;
  players: readonly { position: number; user: { email: string } }[];
  picks: readonly { number: number; name: string; normalizedName: string }[];
  /** Its rounds beyond the fifth; none by default. */
  extraRounds?: readonly { number: number }[];
};

/** What an extra name is checked against, besides the draft. */
export type ExtraFacts = {
  /** The draft's year is over, which closes its extra rounds. */
  yearOver?: boolean;
  /** The normalized names of the year's deaths outside the lists. */
  dead?: readonly string[];
};

/** Whether this turn is in an extra round that the year does not have. */
export function lacksRound(season: PickedSeason, turn: number): boolean {
  if (turn <= INITIAL_TURNS) return false;
  const round = roundOfTurn(turn);
  return !season.extraRounds?.some((each) => each.number === round);
}

/** What to do about a pick, given the year's draft as stored, if any. */
export function planPick(
  season: PickedSeason | undefined,
  asked: PickRequest,
  { yearOver = false, dead = [] }: ExtraFacts = {},
): PickStep {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.find((each) => each.user.email === asked.email);
  if (!player) return "not_a_player";
  if (lacksRound(season, asked.number)) {
    // Its owner saw the turn, so the round was cancelled since.
    const own = turnPosition(asked.number) === player.position;
    const done = season.picks.length >= INITIAL_TURNS;
    return own && done ? "round_closed" : "no_round";
  }
  const taken = season.picks.find((pick) => pick.number === asked.number);
  if (taken) {
    const own = turnPosition(asked.number) === player.position;
    return own && taken.name === asked.name ? "saved" : "turn_over";
  }
  const extra = asked.number > INITIAL_TURNS;
  if (extra && yearOver) return "round_closed";
  const turn = nextTurn(season.picks.length, {
    extraRounds: season.extraRounds?.length,
  });
  if (turn?.number !== asked.number) return "turn_over";
  if (turn.position !== player.position) return "not_on_turn";
  const normalized = normalizePickName(asked.name);
  if (season.picks.some((pick) => pick.normalizedName === normalized)) {
    return "name_taken";
  }
  return extra && dead.includes(normalized) ? "already_dead" : "save";
}
