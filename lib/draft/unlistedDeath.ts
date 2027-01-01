// The deaths of people who are in no list: which requests to record or to undo
// one are carried out. The dates follow death.ts, and two names are the same as
// they are for picks. The browser and the server share these.
import { dateProblem } from "./death";
import { normalizePickName } from "./pickName";
import { INITIAL_TURNS } from "./turnPosition";

/** A recorded death of someone in no list. */
export type UnlistedDeath = { name: string; date: string };

/**
 * The answer to a request about such a death; null when it is done, now or by
 * an earlier copy. `on_list`: the name is on one of the four lists. The others
 * are as for a listed death.
 */
export type UnlistedResult = {
  problem:
    "already_recorded" | "changed" | "undone" | "on_list" | "failed" | null;
};

export type UnlistedStep =
  | Exclude<UnlistedResult["problem"], "failed" | null>
  | "not_over"
  | "bad_date"
  /** It is already as asked. */
  | "done"
  /** Save the death, or delete it. */
  | "write";

/** The year's draft, with the record of the name asked about, if any. */
export type UnlistedSeason = {
  createdAt: Date;
  picks: readonly { normalizedName: string }[];
  unlistedDeaths: readonly { diedOn: Date }[];
};

export type UnlistedRequest = UnlistedDeath & {
  year: number;
  startedAt: string;
};

export function samePerson(one: string, other: string): boolean {
  return normalizePickName(one) === normalizePickName(other);
}

const storedDate = (season: UnlistedSeason) =>
  season.unlistedDeaths[0]?.diedOn.toISOString().slice(0, 10) ?? null;

/** The checks both requests share. */
function checkDraft(season: UnlistedSeason | null, asked: UnlistedRequest) {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  return season.picks.length < INITIAL_TURNS ? "not_over" : null;
}

function planRecord(
  season: UnlistedSeason | null,
  asked: UnlistedRequest,
  today: string,
): UnlistedStep {
  const problem = checkDraft(season, asked);
  if (problem) return problem;
  if (dateProblem(asked.date, asked.year, today)) return "bad_date";
  const name = normalizePickName(asked.name);
  const listed = season!.picks.some((pick) => pick.normalizedName === name);
  if (listed) return "on_list";
  const stored = storedDate(season!);
  if (stored === null) return "write";
  return stored === asked.date ? "done" : "already_recorded";
}

function planRemoval(
  season: UnlistedSeason | null,
  asked: UnlistedRequest,
): UnlistedStep {
  const problem = checkDraft(season, asked);
  if (problem) return problem;
  const stored = storedDate(season!);
  if (stored === null) return "done";
  // Only the date on screen: an old page never erases a newer record.
  return stored === asked.date ? "write" : "changed";
}

/** What to do about a request, given the year's draft as stored, if any. */
export function planUnlisted(
  action: "record" | "undo",
  season: UnlistedSeason | null,
  asked: UnlistedRequest,
  today: string,
): UnlistedStep {
  return action === "record"
    ? planRecord(season, asked, today)
    : planRemoval(season, asked);
}
