// Friends and seasons written straight to the disposable database. Used by
// `*.db.test.ts` files, with `@/testing/useTestDatabase`.
import { getDb } from "@/lib/db/getDb";

export const NAMES = ["Ana", "Bia", "Caio", "Duda"];

export function emailOf(name: string): string {
  return `${name.toLowerCase()}@example.com`;
}

/** One record per name, as if each had signed in. Returns the ids in order. */
export async function addFriends(names: string[] = NAMES): Promise<string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const { id } = await getDb().user.create({
      data: {
        email: emailOf(name),
        name,
        signedInAt: new Date("2026-01-01T00:00:00Z"),
      },
    });
    ids.push(id);
  }
  return ids;
}

/** A stored draft, its players in this order. */
export function addSeason(year: number, playerIds: string[]) {
  return getDb().season.create({
    data: {
      year,
      startedByUserId: playerIds[0],
      players: {
        create: playerIds.map((userId, index) => ({
          userId,
          position: index + 1,
        })),
      },
    },
  });
}

/** Every stored season with its players in draft order. */
export function seasons() {
  return getDb().season.findMany({
    orderBy: { year: "asc" },
    include: { players: { orderBy: { position: "asc" } } },
  });
}

export async function stored() {
  return {
    seasons: await getDb().season.count(),
    players: await getDb().seasonPlayer.count(),
  };
}
