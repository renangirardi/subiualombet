import { getDb } from "./getDb";

export type FriendSignIn = {
  email: string;
  name: string;
  imageUrl: string | null;
  signedInAt: Date;
};

export type FriendRecord = FriendSignIn & { id: string };

const fields = {
  id: true,
  email: true,
  name: true,
  imageUrl: true,
  signedInAt: true,
} as const;

/**
 * Returns the friend's record, after creating it or moving it forward to this
 * sign-in. A sign-in older than the stored one changes nothing. Safe under
 * simultaneous calls: each write carries its own condition.
 */
export async function saveFriendSignIn(
  signIn: FriendSignIn,
): Promise<FriendRecord> {
  const users = getDb().user;
  const where = { email: signIn.email };
  const stored = await users.findUnique({ where, select: fields });
  // Only spares writes; the statements below decide on their own.
  if (stored && stored.signedInAt >= signIn.signedInAt) return stored;
  if (!stored) {
    await users.createMany({ data: [signIn], skipDuplicates: true });
  }
  await users.updateMany({
    where: { ...where, signedInAt: { lt: signIn.signedInAt } },
    data: signIn,
  });
  return users.findUniqueOrThrow({ where, select: fields });
}
