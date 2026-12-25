import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";

/**
 * The access check of the pages: the friend, null when not signed in, or
 * "unavailable" without a database.
 */
export async function readFriend() {
  try {
    return await getSignedInFriend();
  } catch (error) {
    if (error instanceof FriendRecordUnavailableError) return "unavailable";
    throw error;
  }
}
