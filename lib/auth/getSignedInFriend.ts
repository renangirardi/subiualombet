import { headers } from "next/headers";
import { logEvent } from "@/lib/logging/logEvent";
import type { Auth } from "./createAuth";
import { getAuth } from "./getAuth";
import { isAllowedFriend } from "./isAllowedFriend";
import { recordFriend } from "./recordFriend";

export type SignedInFriend = {
  /** The friend's record: the only reference other tables store. */
  id: string;
  email: string;
  /** As Google reports it; empty when Google sends none. */
  name: string;
  imageUrl: string | null;
};

async function readSession(auth: Auth, requestHeaders: Headers) {
  try {
    return await auth.api.getSession({ headers: requestHeaders });
  } catch {
    logEvent("warn", "session_unreadable");
    return null;
  }
}

/**
 * The check every protected page and route calls. It verifies the session, the
 * verified flag and the list each time, then finds or creates the friend's
 * record. Null means not signed in; FriendRecordUnavailableError means signed
 * in, but the database failed.
 */
export async function getSignedInFriend(): Promise<SignedInFriend | null> {
  // Read first: it keeps every caller out of static rendering.
  const requestHeaders = await headers();
  const auth = getAuth();
  if (!auth) return null;
  const session = await readSession(auth, requestHeaders);
  if (!session || !isAllowedFriend(session.user)) return null;
  const { id, email, name, imageUrl } = await recordFriend({
    ...session.user,
    // The original sign-in: sessions are never renewed (createAuth).
    signedInAt: new Date(session.session.createdAt),
  });
  return { id, email, name, imageUrl };
}
