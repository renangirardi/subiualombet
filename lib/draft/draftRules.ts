/**
 * The group: a draft has exactly this many players, in places 1 to this number
 * of the draft order.
 */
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
