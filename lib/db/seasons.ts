import { getDb } from "./getDb";
import { Prisma } from "./generated/client";

const UNIQUE_VIOLATION = "P2002";
const RECORD_NOT_FOUND = "P2025";

/**
 * The drafts of these years, each with its players in draft order, its picks in
 * turn order and its extra rounds.
 */
export function findSeasons(years: number[]) {
  return getDb().season.findMany({
    where: { year: { in: years } },
    select: {
      year: true,
      createdAt: true,
      players: {
        orderBy: { position: "asc" },
        select: {
          position: true,
          user: { select: { email: true, name: true, imageUrl: true } },
        },
      },
      picks: {
        orderBy: { number: "asc" },
        select: { number: true, name: true, normalizedName: true },
      },
      extraRounds: { orderBy: { number: "asc" }, select: { number: true } },
    },
  });
}

/** The records of these addresses, of the friends who ever signed in. */
export function findFriends(emails: readonly string[]) {
  return getDb().user.findMany({
    where: { email: { in: [...emails] } },
    select: { id: true, email: true, name: true },
  });
}

export type NewSeason = {
  year: number;
  startedByUserId: string;
  /** The players' records in draft order. */
  playerIds: string[];
};

/**
 * Saves the season and its players in one transaction, and returns its id. Null
 * when the year already has a draft, also when another request has just won.
 */
export async function createSeason(season: NewSeason): Promise<string | null> {
  const { year, startedByUserId, playerIds } = season;
  const players = playerIds.map((userId, index) => ({
    userId,
    position: index + 1,
  }));
  try {
    const created = await getDb().season.create({
      data: { year, startedByUserId, players: { create: players } },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    const taken =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_VIOLATION;
    // Any other duplicate is a fault: only a stored year means another won.
    if (taken && (await getDb().season.count({ where: { year } }))) return null;
    throw error;
  }
}

/**
 * Deletes the draft of this year saved at this moment, and returns its id; null
 * when there is none. One statement, so that no newer draft of the year can
 * match and the players go with the season or not at all: a record that blocks
 * the deletion leaves the whole draft in place.
 */
export async function deleteSeason(
  year: number,
  createdAt: Date,
): Promise<string | null> {
  try {
    const deleted = await getDb().season.delete({
      where: { year, createdAt },
      select: { id: true },
    });
    return deleted.id;
  } catch (error) {
    const missing =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND;
    if (missing) return null;
    throw error;
  }
}
