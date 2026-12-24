/** The group: a draft has exactly this many players. */
export const PLAYER_COUNT = 4;

export const FIRST_SEASON_YEAR = 2000;
export const LAST_SEASON_YEAR = 2100;

export function isSeasonYear(year: number): boolean {
  return (
    Number.isInteger(year) &&
    year >= FIRST_SEASON_YEAR &&
    year <= LAST_SEASON_YEAR
  );
}

/** A place in the draft order, from 1 to the number of players. */
export function isDraftPosition(position: number): boolean {
  return (
    Number.isInteger(position) && position >= 1 && position <= PLAYER_COUNT
  );
}
