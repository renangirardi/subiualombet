import { normalizePickName } from "./pickName";
import type { PickedSeason, PickRequest } from "./planPick";
import { turnPosition } from "./turnPosition";

export type CorrectionStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_a_player"
  /** The turn has no pick, or it is another friend's. */
  | "not_own_pick"
  /** The pick already has exactly this name. */
  | "saved"
  /** The pick no longer has the name the friend saw. */
  | "changed"
  | "name_taken"
  | "save";

export type CorrectionRequest = PickRequest & {
  /** The saved name the friend saw. */
  current: string;
};

/**
 * What to do about a correction, given the year's draft as stored, if any.
 * `number` must be a turn of the draft.
 */
export function planCorrection(
  season: PickedSeason | undefined,
  asked: CorrectionRequest,
): CorrectionStep {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.find((each) => each.user.email === asked.email);
  if (!player) return "not_a_player";
  const pick = season.picks.find((each) => each.number === asked.number);
  if (!pick || turnPosition(asked.number) !== player.position) {
    return "not_own_pick";
  }
  if (pick.name === asked.name) return "saved";
  if (pick.name !== asked.current) return "changed";
  const normalized = normalizePickName(asked.name);
  // A pick is not a duplicate of itself.
  return season.picks.some(
    (each) => each !== pick && each.normalizedName === normalized,
  )
    ? "name_taken"
    : "save";
}
