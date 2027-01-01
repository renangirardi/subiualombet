import { PLAYER_COUNT } from "./draftRules";

/** The rounds of the initial draft, and its turns. */
export const INITIAL_ROUNDS = 5;
export const INITIAL_TURNS = PLAYER_COUNT * INITIAL_ROUNDS;
/** One for each month without points, from January to November. */
export const MAX_EXTRA_ROUNDS = 11;
/** The last turn any year can have. */
export const TURN_LIMIT = PLAYER_COUNT * (INITIAL_ROUNDS + MAX_EXTRA_ROUNDS);

/** What a year's board says of its extra rounds; nothing when it has none. */
export type ExtraRounds = {
  /** How many there are. */
  extraRounds?: number;
  /** The year is over, so no turn of theirs is pending. */
  extraClosed?: boolean;
};

/** The turns of a draft with this many extra rounds. */
export const turnCount = (extraRounds = 0) =>
  PLAYER_COUNT * (INITIAL_ROUNDS + extraRounds);

export const roundOfTurn = (turn: number) => Math.ceil(turn / PLAYER_COUNT);

export type Turn = {
  /** From 1 to TURN_LIMIT, across the whole draft. */
  number: number;
  /** The player's place in the drawn order, from 1 to PLAYER_COUNT. */
  position: number;
};

export type Round = { number: number; reversed: boolean; turns: Turn[] };

/** The draft is a snake: every second round runs the drawn order backwards. */
const isReversed = (round: number) => round % 2 === 0;

/**
 * Whose turn it is: the place in the drawn order of turn `turn`. Throws a
 * RangeError for anything but a whole number from 1 to TURN_LIMIT.
 */
export function turnPosition(turn: number): number {
  if (!Number.isInteger(turn) || turn < 1 || turn > TURN_LIMIT) {
    throw new RangeError("no such turn");
  }
  const place = ((turn - 1) % PLAYER_COUNT) + 1;
  return isReversed(roundOfTurn(turn)) ? PLAYER_COUNT + 1 - place : place;
}

/**
 * The turn that follows `picked` saved picks, or null when none is pending:
 * every turn has its pick, or what is left is in a closed extra round.
 */
export function nextTurn(
  picked: number,
  { extraRounds = 0, extraClosed = false }: ExtraRounds = {},
): Turn | null {
  if (picked >= turnCount(extraRounds)) return null;
  if (extraClosed && picked >= INITIAL_TURNS) return null;
  return { number: picked + 1, position: turnPosition(picked + 1) };
}

/** Every turn of a draft, round by round. */
export function draftRounds(extraRounds = 0): Round[] {
  const length = INITIAL_ROUNDS + extraRounds;
  return Array.from({ length }, (_, index) => {
    const round = index + 1;
    const turns = Array.from({ length: PLAYER_COUNT }, (_, place) => {
      const number = index * PLAYER_COUNT + place + 1;
      return { number, position: turnPosition(number) };
    });
    return { number: round, reversed: isReversed(round), turns };
  });
}

/** What a round of the board says about itself, or null for nothing. */
export type RoundState = "current" | "finished" | null;

export type BoardRound = Round & { state: RoundState };

/**
 * The rounds as the board lists them after `picked` saved picks: the one of the
 * next turn, those to come, then the finished ones. With no turn pending they
 * are listed from 1 up, with nothing to say of any.
 */
export function boardRounds(
  picked: number,
  extra: ExtraRounds = {},
): BoardRound[] {
  const turn = nextTurn(picked, extra);
  const rounds = draftRounds(extra.extraRounds);
  if (!turn) return rounds.map((round) => ({ ...round, state: null }));
  const current = roundOfTurn(turn.number);
  const marked = rounds.map((round): BoardRound => {
    if (round.number === current) return { ...round, state: "current" };
    return { ...round, state: round.number < current ? "finished" : null };
  });
  return [...marked.slice(current - 1), ...marked.slice(0, current - 1)];
}
