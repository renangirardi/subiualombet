// Stands in for `@/lib/db/saveFriendSignIn` in suites that run without a
// database. It stores nothing: the record is the sign-in itself.
import type { FriendRecord, FriendSignIn } from "@/lib/db/saveFriendSignIn";

export async function saveFriendSignIn(
  signIn: FriendSignIn,
): Promise<FriendRecord> {
  return { ...signIn, id: `record-of-${signIn.email}` };
}
