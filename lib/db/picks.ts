import { getDb } from "./getDb";

export type NewPick = {
  /** The draft the pick was decided on, told apart by when it was saved. */
  year: number;
  createdAt: Date;
  /** The place in the drawn order of the friend who picks. */
  position: number;
  number: number;
  name: string;
  normalizedName: string;
};

/** The record of one place of that very draft, or null when it is gone. */
function findPlayer(year: number, createdAt: Date, position: number) {
  return getDb().seasonPlayer.findFirst({
    where: { position, season: { year, createdAt } },
    select: { id: true, seasonId: true },
  });
}

/**
 * Saves a pick in that very draft and returns the season's id; null when the
 * draft is gone. Throws when the database refuses: the turn or the name is
 * taken, or the draft was deleted meanwhile.
 */
export async function savePick(pick: NewPick): Promise<string | null> {
  const { year, createdAt, position, number, name, normalizedName } = pick;
  const player = await findPlayer(year, createdAt, position);
  if (!player) return null;
  const { seasonId, id: seasonPlayerId } = player;
  await getDb().pick.create({
    data: { seasonId, seasonPlayerId, number, name, normalizedName },
    select: { id: true },
  });
  return seasonId;
}

export type Correction = NewPick & {
  /** The name the pick must still have. */
  current: string;
};

/**
 * Changes the name of one pick and returns the season's id; null when the draft
 * is gone or the turn of this place no longer has the name `current`. The
 * conditions are in the statement that writes, so that Postgres checks them
 * again after a request that came first. Throws when the database refuses: the
 * name is taken.
 */
export async function saveCorrection(
  correction: Correction,
): Promise<string | null> {
  const { year, createdAt, position, number } = correction;
  const { current, name, normalizedName } = correction;
  const player = await findPlayer(year, createdAt, position);
  if (!player) return null;
  const { count } = await getDb().pick.updateMany({
    // Columns of `picks` only: a filter through a relation would be checked
    // apart from the write.
    where: { seasonPlayerId: player.id, number, name: current },
    data: { name, normalizedName },
  });
  return count ? player.seasonId : null;
}
