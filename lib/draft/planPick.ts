import { normalizePickName } from "./pickName";
import { nextTurn, turnPosition } from "./turnPosition";

export type PickStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_a_player"
  /** This friend already saved this name for this turn. */
  | "saved"
  /** That turn has another pick, or is not the next one. */
  | "turn_over"
  | "not_on_turn"
  | "name_taken"
  | "save";

export type PickRequest = {
  startedAt: string;
  number: number;
  /** As cleaned by cleanPickName. */
  name: string;
  /** The signed-in friend's address. */
  email: string;
};

export type PickedSeason = {
  createdAt: Date;
  players: readonly { position: number; user: { email: string } }[];
  picks: readonly { number: number; name: string; normalizedName: string }[];
};

/** What to do about a pick, given the year's draft as stored, if any. */
export function planPick(
  season: PickedSeason | undefined,
  asked: PickRequest,
): PickStep {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.find((each) => each.user.email === asked.email);
  if (!player) return "not_a_player";
  const taken = season.picks.find((pick) => pick.number === asked.number);
  if (taken) {
    const own = turnPosition(asked.number) === player.position;
    return own && taken.name === asked.name ? "saved" : "turn_over";
  }
  const turn = nextTurn(season.picks.length);
  if (turn?.number !== asked.number) return "turn_over";
  if (turn.position !== player.position) return "not_on_turn";
  const normalized = normalizePickName(asked.name);
  return season.picks.some((pick) => pick.normalizedName === normalized)
    ? "name_taken"
    : "save";
}
