import { PLAYER_COUNT } from "./draftRules";

export const ROUND_COUNT = 5;
export const TURN_COUNT = PLAYER_COUNT * ROUND_COUNT;

export type Turn = {
  /** From 1 to TURN_COUNT, across the whole draft. */
  number: number;
  /** The player's place in the drawn order, from 1 to PLAYER_COUNT. */
  position: number;
};

export type Round = { number: number; reversed: boolean; turns: Turn[] };

/** The draft is a snake: every second round runs the drawn order backwards. */
const isReversed = (round: number) => round % 2 === 0;

/**
 * Whose turn it is: the place in the drawn order of turn `turn`. Throws a
 * RangeError for anything but a whole number from 1 to TURN_COUNT.
 */
export function turnPosition(turn: number): number {
  if (!Number.isInteger(turn) || turn < 1 || turn > TURN_COUNT) {
    throw new RangeError("no such turn");
  }
  const place = ((turn - 1) % PLAYER_COUNT) + 1;
  const round = Math.ceil(turn / PLAYER_COUNT);
  return isReversed(round) ? PLAYER_COUNT + 1 - place : place;
}

/**
 * The turn that follows `picked` saved picks, or null when the draft is over.
 */
export function nextTurn(picked: number): Turn | null {
  if (picked >= TURN_COUNT) return null;
  return { number: picked + 1, position: turnPosition(picked + 1) };
}

/** Every turn of a draft, round by round. */
export function draftRounds(): Round[] {
  return Array.from({ length: ROUND_COUNT }, (_, index) => {
    const round = index + 1;
    const turns = Array.from({ length: PLAYER_COUNT }, (_, place) => {
      const number = index * PLAYER_COUNT + place + 1;
      return { number, position: turnPosition(number) };
    });
    return { number: round, reversed: isReversed(round), turns };
  });
}
