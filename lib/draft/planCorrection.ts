import { normalizePickName } from "./pickName";
import { lacksRound, type PickedSeason, type PickRequest } from "./planPick";
import { INITIAL_TURNS, TURN_LIMIT, turnPosition } from "./turnPosition";

export type CorrectionStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_a_player"
  /** A turn above 20 whose round or pick the year does not have. */
  | "no_extra_pick"
  /** The turn has no pick, or it is another friend's. */
  | "not_own_pick"
  /** The pick already has exactly this name. */
  | "saved"
  /** The pick no longer has the name the friend saw. */
  | "changed"
  | "name_taken"
  | "already_dead"
  | "save";

export type CorrectionRequest = PickRequest & {
  /** The saved name the friend saw. */
  current: string;
};

/**
 * What to do about a correction, given the year's draft as stored, if any.
 * `number` must be a turn of the draft. `dead` holds the normalized names of
 * the year's deaths outside the lists, which an extra name may not become.
 */
export function planCorrection(
  season: PickedSeason | undefined,
  asked: CorrectionRequest,
  dead: readonly string[] = [],
): CorrectionStep {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.find((each) => each.user.email === asked.email);
  if (!player) return "not_a_player";
  const pick = season.picks.find((each) => each.number === asked.number);
  const extra = asked.number > INITIAL_TURNS && asked.number <= TURN_LIMIT;
  if (extra && (!pick || lacksRound(season, asked.number))) {
    return "no_extra_pick";
  }
  if (!pick || turnPosition(asked.number) !== player.position) {
    return "not_own_pick";
  }
  if (pick.name === asked.name) return "saved";
  if (pick.name !== asked.current) return "changed";
  const normalized = normalizePickName(asked.name);
  // A pick is not a duplicate of itself.
  if (
    season.picks.some(
      (each) => each !== pick && each.normalizedName === normalized,
    )
  ) {
    return "name_taken";
  }
  // Another case, accents or spaces are still the same person.
  const another = normalized !== pick.normalizedName;
  return extra && another && dead.includes(normalized)
    ? "already_dead"
    : "save";
}
