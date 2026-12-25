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

/**
 * Saves a pick in that very draft and returns the season's id; null when the
 * draft is gone. Throws when the database refuses: the turn or the name is
 * taken, or the draft was deleted meanwhile.
 */
export async function savePick(pick: NewPick): Promise<string | null> {
  const { year, createdAt, position, number, name, normalizedName } = pick;
  const player = await getDb().seasonPlayer.findFirst({
    where: { position, season: { year, createdAt } },
    select: { id: true, seasonId: true },
  });
  if (!player) return null;
  const { seasonId, id: seasonPlayerId } = player;
  await getDb().pick.create({
    data: { seasonId, seasonPlayerId, number, name, normalizedName },
    select: { id: true },
  });
  return seasonId;
}
