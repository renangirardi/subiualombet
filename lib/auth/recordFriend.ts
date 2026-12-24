import { normalizeEmail } from "@/lib/config/readAllowedEmails";
import { saveFriendSignIn, type FriendRecord } from "@/lib/db/saveFriendSignIn";
import { logEvent } from "@/lib/logging/logEvent";
import { FriendRecordUnavailableError } from "./FriendRecordUnavailableError";

const ERROR_CODE = /^[A-Z0-9_]{1,32}$/;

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

/** Only a short code: the error's own text can quote values and addresses. */
function logFailure(error: unknown): void {
  const code = (error as { code?: unknown } | null)?.code;
  const known = typeof code === "string" && ERROR_CODE.test(code);
  logEvent("error", "friend_record_failed", known ? { code } : {});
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
    logFailure(error);
    throw new FriendRecordUnavailableError();
  }
}
