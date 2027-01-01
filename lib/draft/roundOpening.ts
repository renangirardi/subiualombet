// Which month can open an extra round, and what to do about a request to open
// or to cancel one (docs/features/extra-round-opening.md). The page and the
// requests share these, so each is given the moment. Months of the calendar are
// counted in one line, so that December comes right before January.
import { todayOfGame, type Death } from "./death";
import { INITIAL_ROUNDS } from "./turnPosition";

/** A round as stored, with who opened it and how many picks it has. */
export type StoredRound = {
  number: number;
  dryMonth: number;
  createdAt: Date;
  openedBy: { name: string };
  _count: { picks: number };
};

export type RoundFacts = {
  /** The pick of turn 20 alone; empty while the initial draft is not done. */
  picks: readonly { createdAt: Date }[];
  /** In the order of their numbers. */
  extraRounds: readonly StoredRound[];
};

export type RoundSeason = RoundFacts & {
  createdAt: Date;
  players: readonly { user: { email: string } }[];
};

/** What the year page offers a player, and the round it lets them cancel. */
export type RoundSection = {
  offer?: {
    number: number;
    month: number;
    /** The last day it can be opened. */
    until: string;
  };
  open?: {
    number: number;
    month: number;
    openedAt: string;
    /** The friend's name; empty for a friend with none. */
    openedBy: string;
    /** The last day its month could open it again; null once that is over. */
    until: string | null;
  };
};

export type OpeningResult = {
  problem: "undone" | "expired" | "had_points" | "failed" | null;
};

export type CancellingResult = {
  problem:
    "undone" | "changed" | "has_picks" | "round_closed" | "failed" | null;
};

const indexOf = (year: number, month: number) => year * 12 + month - 1;

function monthIndex(moment: Date) {
  const [year, month] = todayOfGame(moment).split("-").map(Number);
  return indexOf(year, month);
}

/** The last day of the month after this one, in which its round is opened. */
const deadline = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);

function hadPoints(year: number, month: number, deaths: readonly Death[]) {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  return deaths.some((death) => death.date.startsWith(prefix));
}

const roundOfMonth = (facts: RoundFacts, month: number) =>
  facts.extraRounds.find((round) => round.dryMonth === month);

const nextNumber = ({ extraRounds }: RoundFacts) =>
  (extraRounds.at(-1)?.number ?? INITIAL_ROUNDS) + 1;

export type MonthStep =
  /** The initial draft is not done, or the month is not over, or too early. */
  | "not_over"
  | "too_early"
  /** The month has its round. */
  | "done"
  | "expired"
  | "had_points"
  | "open";

/** What the month of the draft's year can do now. */
function judgeMonth(
  year: number,
  month: number,
  facts: RoundFacts,
  deaths: readonly Death[],
  now: Date,
): MonthStep {
  const [twentieth] = facts.picks;
  if (!twentieth) return "not_over";
  const asked = indexOf(year, month);
  const current = monthIndex(now);
  if (asked >= current) return "not_over";
  if (asked <= monthIndex(twentieth.createdAt)) return "too_early";
  if (roundOfMonth(facts, month)) return "done";
  if (asked < current - 1) return "expired";
  return hadPoints(year, month, deaths) ? "had_points" : "open";
}

function offerOf(
  year: number,
  facts: RoundFacts,
  deaths: readonly Death[],
  now: Date,
): RoundSection["offer"] {
  const month = monthIndex(now) - 1 - indexOf(year, 1) + 1;
  // December opens no round.
  if (month < 1 || month > 11) return undefined;
  if (judgeMonth(year, month, facts, deaths, now) !== "open") return undefined;
  return { number: nextNumber(facts), month, until: deadline(year, month) };
}

const yearOver = (year: number, now: Date) =>
  monthIndex(now) >= indexOf(year + 1, 1);

function openOf(
  year: number,
  { extraRounds }: RoundFacts,
  now: Date,
): RoundSection["open"] {
  const last = extraRounds.at(-1);
  if (!last || last._count.picks > 0 || yearOver(year, now)) return undefined;
  const { number, dryMonth: month, createdAt, openedBy } = last;
  const again = monthIndex(now) - 1 <= indexOf(year, month);
  return {
    number,
    month,
    openedAt: createdAt.toISOString(),
    openedBy: openedBy.name,
    until: again ? deadline(year, month) : null,
  };
}

/** What the year page has for a player, or null for nothing. */
export function roundSection(
  year: number,
  facts: RoundFacts,
  deaths: readonly Death[],
  now: Date,
): RoundSection | null {
  const offer = offerOf(year, facts, deaths, now);
  const open = openOf(year, facts, now);
  if (!offer && !open) return null;
  return { ...(offer && { offer }), ...(open && { open }) };
}

/** The draft a request was made about, and who makes it. */
type Asked = { year: number; startedAt: string; email: string };

function checkDraft(season: RoundSeason | null, asked: Asked) {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.some(({ user }) => user.email === asked.email);
  return player ? null : "not_a_player";
}

export type OpeningStep =
  | { step: "undone" | "not_a_player" | Exclude<MonthStep, "open"> }
  | { step: "open"; number: number };

/** What to do about a request to open the round of a month without points. */
export function planOpening(
  season: RoundSeason | null,
  asked: Asked & { month: number },
  deaths: readonly Death[],
  now: Date,
): OpeningStep {
  const problem = checkDraft(season, asked);
  if (problem) return { step: problem };
  const step = judgeMonth(asked.year, asked.month, season!, deaths, now);
  return step === "open" ? { step, number: nextNumber(season!) } : { step };
}

export type CancellingStep =
  | "undone"
  | "not_a_player"
  /** No round has that number. */
  | "done"
  /** That number was opened at another moment. */
  | "other_opening"
  | "has_picks"
  | "not_last"
  | "round_closed"
  | "cancel";

/** What to do about a request to cancel a round. */
export function planCancelling(
  season: RoundSeason | null,
  asked: Asked & { number: number; openedAt: string },
  now: Date,
): CancellingStep {
  const problem = checkDraft(season, asked);
  if (problem) return problem;
  const { extraRounds } = season!;
  const round = extraRounds.find((each) => each.number === asked.number);
  if (!round) return "done";
  if (round.createdAt.toISOString() !== asked.openedAt) return "other_opening";
  if (round._count.picks > 0) return "has_picks";
  if (round !== extraRounds.at(-1)) return "not_last";
  return yearOver(asked.year, now) ? "round_closed" : "cancel";
}
