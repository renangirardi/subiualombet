// The extra rounds as opening and cancelling need them. Nothing else writes the
// table `extra_rounds`, and nothing here writes another one.
import { findDeaths } from "./deaths";
import type { Prisma } from "./generated/client";
import { getDb } from "./getDb";

// Connecting may take as long as any query's connection (getDb.ts), and a
// request may wait for the one before it.
const LIMITS = { maxWait: 5000, timeout: 10_000 };

const roundFacts = {
  // The pick that completes the initial draft.
  picks: { where: { number: 20 }, select: { createdAt: true } },
  extraRounds: {
    orderBy: { number: "asc" },
    select: {
      number: true,
      dryMonth: true,
      createdAt: true,
      openedBy: { select: { name: true } },
      _count: { select: { picks: true } },
    },
  },
} satisfies Prisma.SeasonSelect;

/** The rounds of that very draft, or null when it is gone. */
export function findRoundFacts(year: number, createdAt: Date) {
  return getDb().season.findUnique({
    where: { year, createdAt },
    select: roundFacts,
  });
}

export type NewRound = {
  number: number;
  dryMonth: number;
  openedByUserId: string;
  createdAt: Date;
};

async function readLocked(tx: Prisma.TransactionClient, year: number) {
  // First, so that all that is read next stays so until the write. It makes a
  // pick of this season wait too: its foreign key refers to this row.
  await tx.$queryRaw`SELECT id FROM seasons WHERE year = ${year} FOR UPDATE`;
  const season = await tx.season.findUnique({
    where: { year },
    select: {
      id: true,
      createdAt: true,
      players: { select: { user: { select: { email: true } } } },
      ...roundFacts,
    },
  });
  const deaths = season ? await findDeaths(year, season.createdAt, tx) : [];
  return { season, deaths };
}

type Locked = Awaited<ReturnType<typeof readLocked>> & {
  open: (round: NewRound) => Promise<unknown>;
  cancel: (number: number) => Promise<unknown>;
};

/**
 * Runs `work` in a transaction that first locks the year's season, so that one
 * opening or cancelling happens at a time. `season` is null without a draft.
 */
export function withLockedSeason<Result>(
  year: number,
  work: (locked: Locked) => Promise<Result>,
): Promise<Result> {
  return getDb().$transaction(async (tx) => {
    const read = await readLocked(tx, year);
    const seasonId = read.season?.id ?? "";
    return work({
      ...read,
      open: (round) =>
        tx.extraRound.create({
          data: { seasonId, ...round },
          select: { id: true },
        }),
      cancel: (number) =>
        tx.extraRound.deleteMany({ where: { seasonId, number } }),
    });
  }, LIMITS);
}
