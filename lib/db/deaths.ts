import type { Prisma } from "./generated/client";
import { getDb } from "./getDb";

// A `date` column goes through Prisma as midnight UTC of that day.
const toColumn = (date: string) => new Date(`${date}T00:00:00.000Z`);

export type DeathPick = {
  /** The draft the request was decided on, told apart by when it was saved. */
  year: number;
  createdAt: Date;
  /** The turn of the pick. */
  number: number;
};

/** The recorded deaths of that very draft, each with its pick's turn. */
export async function findDeaths(
  year: number,
  createdAt: Date,
  db: Prisma.TransactionClient = getDb(),
) {
  const deaths = await db.death.findMany({
    where: { pick: { season: { year, createdAt } } },
    select: { diedOn: true, pick: { select: { number: true } } },
  });
  return deaths.map(({ diedOn, pick }) => ({
    number: pick.number,
    date: diedOn.toISOString().slice(0, 10),
  }));
}

/**
 * The draft of this year as a request about a death needs it: how many picks it
 * has, and the death of one turn's pick. Null without a draft.
 */
export function findDeathSeason(year: number, number: number) {
  return getDb().season.findUnique({
    where: { year },
    select: {
      createdAt: true,
      picks: {
        where: { number },
        select: { death: { select: { diedOn: true } } },
      },
      _count: { select: { picks: true } },
    },
  });
}

function findPick({ year, createdAt, number }: DeathPick) {
  return getDb().pick.findFirst({
    where: { number, season: { year, createdAt } },
    select: { id: true, seasonId: true },
  });
}

/**
 * Saves the death of one pick and returns the season's id; null when the pick is
 * gone. Throws when the database refuses: the pick already has a death.
 */
export async function saveDeath(
  death: DeathPick & { date: string; userId: string },
): Promise<string | null> {
  const pick = await findPick(death);
  if (!pick) return null;
  await getDb().death.create({
    data: {
      pickId: pick.id,
      diedOn: toColumn(death.date),
      recordedByUserId: death.userId,
    },
    select: { id: true },
  });
  return pick.seasonId;
}

/**
 * Deletes the death of one pick, only if it still has this date, and returns the
 * season's id; null when nothing was deleted.
 */
export async function deleteDeath(
  death: DeathPick & { date: string },
): Promise<string | null> {
  const pick = await findPick(death);
  if (!pick) return null;
  const { count } = await getDb().death.deleteMany({
    // Columns of `deaths` only, so that Postgres checks them again after a
    // request that came first.
    where: { pickId: pick.id, diedOn: toColumn(death.date) },
  });
  return count ? pick.seasonId : null;
}
