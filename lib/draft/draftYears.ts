import { isSeasonYear } from "./draftRules";

export const GAME_TIME_ZONE = "America/Sao_Paulo";
const DECEMBER = 12;

const calendar = new Intl.DateTimeFormat("en-US", {
  timeZone: GAME_TIME_ZONE,
  year: "numeric",
  month: "numeric",
});

export type DraftYears = {
  current: number;
  next: number;
  /** The year offered first: the next one in December. */
  suggested: number;
  /** The remaining one of current and next. */
  other: number;
};

/** The years a draft can have at this moment, by the game's time zone. */
export function draftYears(now: Date): DraftYears {
  const parts = calendar.formatToParts(now);
  const read = (type: "year" | "month") =>
    Number(parts.find((part) => part.type === type)!.value);
  const current = read("year");
  const next = current + 1;
  return read("month") === DECEMBER
    ? { current, next, suggested: next, other: current }
    : { current, next, suggested: current, other: next };
}

/** The current and next years that a season may have. */
export function openYears({ current, next }: DraftYears): number[] {
  return [current, next].filter(isSeasonYear);
}
