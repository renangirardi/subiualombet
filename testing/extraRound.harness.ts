// Writes extra rounds and their picks to the disposable database, as
// `extra-round-opening` will: nothing in the app opens a round yet.
import { getDb } from "@/lib/db/getDb";
import { normalizePickName } from "@/lib/draft/pickName";
import { roundOfTurn, turnPosition } from "@/lib/draft/turnPosition";

const findSeason = (year: number) =>
  getDb().season.findUniqueOrThrow({
    where: { year },
    select: { id: true, startedByUserId: true },
  });

/** Opens round `number` of this year's draft, for that month without points. */
export async function openExtraRound(
  number: number,
  dryMonth: number,
  year = 2027,
) {
  const { id: seasonId, startedByUserId } = await findSeason(year);
  return getDb().extraRound.create({
    data: { seasonId, number, dryMonth, openedByUserId: startedByUserId },
  });
}

/**
 * Stores the pick of a turn above 20, by the owner of the turn, as made at this
 * moment. Its round must be open.
 */
export async function addExtraPick(
  number: number,
  name: string,
  createdAt: Date,
  year = 2027,
) {
  const { id: seasonId } = await findSeason(year);
  const [player, round] = await Promise.all([
    getDb().seasonPlayer.findFirstOrThrow({
      where: { seasonId, position: turnPosition(number) },
      select: { id: true },
    }),
    getDb().extraRound.findFirstOrThrow({
      where: { seasonId, number: roundOfTurn(number) },
      select: { id: true },
    }),
  ]);
  return getDb().pick.create({
    data: {
      seasonId,
      seasonPlayerId: player.id,
      extraRoundId: round.id,
      number,
      name,
      normalizedName: normalizePickName(name),
      createdAt,
    },
  });
}
