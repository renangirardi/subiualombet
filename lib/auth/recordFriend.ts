import { normalizeEmail } from "@/lib/config/readAllowedEmails";
import { saveFriendSignIn, type FriendRecord } from "@/lib/db/saveFriendSignIn";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { FriendRecordUnavailableError } from "./FriendRecordUnavailableError";

export type SignInProfile = {
  email: string;
  name: string;
  image?: string | null;
  signedInAt: Date;
};

function httpsOrNull(address: string | null | undefined): string | null {
  if (!address || !URL.canParse(address)) return null;
  return new URL(address).protocol === "https:" ? address : null;
}

/**
 * The only writer of friend records. Call it after the access check has passed.
 * Throws FriendRecordUnavailableError when the database fails.
 */
export async function recordFriend(
  profile: SignInProfile,
): Promise<FriendRecord> {
  try {
    return await saveFriendSignIn({
      email: normalizeEmail(profile.email),
      name: profile.name.trim(),
      imageUrl: httpsOrNull(profile.image),
      signedInAt: profile.signedInAt,
    });
  } catch (error) {
    logEvent("error", "friend_record_failed", errorCode(error));
    throw new FriendRecordUnavailableError();
  }
}
