import { isSeasonYear } from "./draftRules";

const FOUR_DIGITS = /^[0-9]{4}$/;

/**
 * The year written in an address: four plain digits of a year that may have a
 * draft, or null. Stricter than `Number`, which also takes "02027" and "2027.0".
 */
export function parseSeasonYear(text: string): number | null {
  const year = FOUR_DIGITS.test(text) ? Number(text) : null;
  return year !== null && isSeasonYear(year) ? year : null;
}
