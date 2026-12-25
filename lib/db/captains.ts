import { getDb } from "./getDb";

/**
 * The draft of this year as the choice of captains needs it: its players, each
 * with the turn of their captain pick, and how many picks it has. Null without
 * a draft.
 */
export function findCaptainSeason(year: number) {
  return getDb().season.findUnique({
    where: { year },
    select: {
      createdAt: true,
      players: {
        select: {
          position: true,
          user: { select: { email: true } },
          captainPick: { select: { number: true } },
        },
      },
      _count: { select: { picks: true } },
    },
  });
}

export type NewCaptain = {
  /** The draft the choice was decided on, told apart by when it was saved. */
  year: number;
  createdAt: Date;
  /** The place in the drawn order of the friend who chooses. */
  position: number;
  /** The turn of the pick. */
  number: number;
};

/**
 * Makes this pick the player's captain and returns the season's id; null when
 * the draft or the pick is gone, or the player already has a captain. The
 * latter condition is in the statement that writes, so that Postgres checks it
 * again after a request that came first. Throws when the database refuses: the
 * pick is another player's.
 */
export async function saveCaptain(captain: NewCaptain): Promise<string | null> {
  const { year, createdAt, position, number } = captain;
  const season = { year, createdAt };
  const [player, pick] = await Promise.all([
    getDb().seasonPlayer.findFirst({
      where: { position, season },
      select: { id: true, seasonId: true },
    }),
    getDb().pick.findFirst({
      where: { number, season },
      select: { id: true },
    }),
  ]);
  if (!player || !pick) return null;
  const { count } = await getDb().seasonPlayer.updateMany({
    where: { id: player.id, captainPickId: null },
    data: { captainPickId: pick.id },
  });
  return count ? player.seasonId : null;
}
