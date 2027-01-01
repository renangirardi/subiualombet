import { getDb } from "./getDb";

// A `date` column goes through Prisma as midnight UTC of that day.
const toColumn = (date: string) => new Date(`${date}T00:00:00.000Z`);

export type UnlistedRecord = {
  /** The draft the request was decided on, told apart by when it was saved. */
  year: number;
  createdAt: Date;
  normalizedName: string;
  date: string;
};

/**
 * The deaths of people in no list of that very draft: latest date first, and on
 * the same date the first recorded first.
 */
export async function findUnlistedDeaths(year: number, createdAt: Date) {
  const deaths = await getDb().unlistedDeath.findMany({
    where: { season: { year, createdAt } },
    orderBy: [{ diedOn: "desc" }, { createdAt: "asc" }],
    select: { name: true, diedOn: true },
  });
  return deaths.map(({ name, diedOn }) => ({
    name,
    date: diedOn.toISOString().slice(0, 10),
  }));
}

/**
 * The draft of this year as a request about such a death needs it: the names of
 * its picks, and the record of the name asked about. Null without a draft.
 */
export function findUnlistedSeason(year: number, normalizedName: string) {
  return getDb().season.findUnique({
    where: { year },
    select: {
      createdAt: true,
      picks: { select: { normalizedName: true } },
      unlistedDeaths: { where: { normalizedName }, select: { diedOn: true } },
    },
  });
}

/** The normalized names of that very draft's deaths outside the lists. */
export async function findUnlistedNames(year: number, createdAt: Date) {
  const deaths = await getDb().unlistedDeath.findMany({
    where: { season: { year, createdAt } },
    select: { normalizedName: true },
  });
  return deaths.map((each) => each.normalizedName);
}

function findSeason({ year, createdAt }: UnlistedRecord) {
  return getDb().season.findFirst({
    where: { year, createdAt },
    select: { id: true },
  });
}

/**
 * Saves the record and returns the season's id; null when the draft is gone.
 * Throws when the database refuses: the name already has a record.
 */
export async function saveUnlistedDeath(
  death: UnlistedRecord & { name: string; userId: string },
): Promise<string | null> {
  const season = await findSeason(death);
  if (!season) return null;
  await getDb().unlistedDeath.create({
    data: {
      seasonId: season.id,
      name: death.name,
      normalizedName: death.normalizedName,
      diedOn: toColumn(death.date),
      recordedByUserId: death.userId,
    },
    select: { id: true },
  });
  return season.id;
}

/**
 * Deletes the record of a name, only if it still has this date, and returns the
 * season's id; null when nothing was deleted.
 */
export async function deleteUnlistedDeath(
  death: UnlistedRecord,
): Promise<string | null> {
  const season = await findSeason(death);
  if (!season) return null;
  const { count } = await getDb().unlistedDeath.deleteMany({
    // Columns of this table only, so that Postgres checks them again after a
    // request that came first.
    where: {
      seasonId: season.id,
      normalizedName: death.normalizedName,
      diedOn: toColumn(death.date),
    },
  });
  return count ? season.id : null;
}
