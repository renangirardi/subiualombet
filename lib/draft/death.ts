// The recorded deaths: which dates count, and what to do about a request to
// record or to undo one. The browser and the server share these, so each is
// given the moment. Dates are written "2027-07-28" and compared as text: a
// `Date` made from one is UTC, a day earlier in the game's time zone.
import { GAME_TIME_ZONE } from "./draftYears";
import { INITIAL_TURNS, turnPosition } from "./turnPosition";

const calendar = new Intl.DateTimeFormat("en-US", {
  timeZone: GAME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** A recorded death: the pick's turn and the date. */
export type Death = { number: number; date: string };

export type DeathAction = "record" | "undo";

/**
 * The answer to a request about a death; null when it is done, now or by an
 * earlier copy. `already_recorded` and `changed`: the death has another date.
 * `undone`: that draft is gone.
 */
export type DeathResult = {
  problem: "already_recorded" | "changed" | "undone" | "failed" | null;
};

/** The calendar day of this moment, by the game's time zone. */
export function todayOfGame(now: Date): string {
  const parts = calendar.formatToParts(now);
  const read = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)!.value;
  return `${read("year")}-${read("month")}-${read("day")}`;
}

/** Whether this is a day of the calendar, written as above. */
export function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const moment = new Date(`${text}T00:00:00Z`);
  // "2027-02-29" would otherwise be taken as 1 March.
  return (
    !Number.isNaN(moment.getTime()) && moment.toISOString().startsWith(text)
  );
}

/** Whether any date of the draft's year is valid yet. */
export function datesOpen(year: number, today: string): boolean {
  return today >= `${year}-01-01`;
}

/** The first and last dates that may be recorded today. */
export function dateLimits(year: number, today: string) {
  const end = `${year}-12-31`;
  return { min: `${year}-01-01`, max: today < end ? today : end };
}

export type DateProblem = "no_date" | "wrong_year" | "future";

/** Why this date does not count for that year's draft, or null. */
export function dateProblem(
  date: string,
  year: number,
  today: string,
): DateProblem | null {
  if (!isDay(date)) return "no_date";
  if (!date.startsWith(`${year}-`)) return "wrong_year";
  return date > today ? "future" : null;
}

/** As the interface writes a date: "28/07/2027". */
export function showDate(date: string): string {
  return date.split("-").reverse().join("/");
}

/**
 * The turns of one place of the draft order, in the order of its names: those of
 * the initial draft, or of a draft of `count` turns.
 */
export function turnsOf(position: number, count = INITIAL_TURNS): number[] {
  return Array.from({ length: count }, (_, index) => index + 1).filter(
    (turn) => turnPosition(turn) === position,
  );
}

export type DeathStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_over"
  /** A turn above 20 with no pick. */
  | "no_extra_pick"
  | "bad_date"
  /** It is already as asked. */
  | "done"
  | "already_recorded"
  | "changed"
  /** Save the death, or delete it. */
  | "write";

/** The year's draft, with its pick of the turn asked about. */
export type DeathSeason = {
  createdAt: Date;
  picks: readonly { death: { diedOn: Date } | null }[];
  _count: { picks: number };
};

/** What is known of the pick of a turn above 20: the day it was made. */
type PickedOn = string | null;

export type DeathRequest = Death & { year: number; startedAt: string };

const storedDate = (season: DeathSeason) =>
  season.picks[0]?.death?.diedOn.toISOString().slice(0, 10) ?? null;

/** The checks both requests share. */
function checkDraft(
  season: DeathSeason | null,
  asked: DeathRequest,
  pickedOn: PickedOn,
) {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  if (season._count.picks < INITIAL_TURNS) return "not_over";
  const missing = asked.number > INITIAL_TURNS && pickedOn === null;
  return missing ? "no_extra_pick" : null;
}

function planRecord(
  season: DeathSeason | null,
  asked: DeathRequest,
  today: string,
  pickedOn: PickedOn,
): DeathStep {
  const problem = checkDraft(season, asked, pickedOn);
  if (problem) return problem;
  if (dateProblem(asked.date, asked.year, today)) return "bad_date";
  // An extra name counts from the day of its pick, that day included.
  if (pickedOn !== null && asked.date < pickedOn) return "bad_date";
  const stored = storedDate(season!);
  if (stored === null) return "write";
  return stored === asked.date ? "done" : "already_recorded";
}

function planRemoval(
  season: DeathSeason | null,
  asked: DeathRequest,
  pickedOn: PickedOn,
): DeathStep {
  const problem = checkDraft(season, asked, pickedOn);
  if (problem) return problem;
  const stored = storedDate(season!);
  if (stored === null) return "done";
  // Only the date on screen: an old page never erases a newer record.
  return stored === asked.date ? "write" : "changed";
}

/**
 * What to do about a request, given the year's draft as stored, if any.
 * `pickedOn` is the day of the pick, needed only for a turn above 20.
 */
export function planDeath(
  action: DeathAction,
  season: DeathSeason | null,
  asked: DeathRequest,
  today: string,
  pickedOn: PickedOn = null,
): DeathStep {
  return action === "record"
    ? planRecord(season, asked, today, pickedOn)
    : planRemoval(season, asked, pickedOn);
}
