import { headers } from "next/headers";
import { logEvent } from "@/lib/logging/logEvent";
import type { Auth } from "./createAuth";
import { findListPosition } from "./findListPosition";
import { getAuth } from "./getAuth";
import { isAllowedFriend } from "./isAllowedFriend";
import { recordFriend } from "./recordFriend";
import { readTestIdentity } from "./testSession";

export type SignedInFriend = {
  /** The friend's record: the only reference other tables store. */
  id: string;
  email: string;
  /** As Google reports it, empty when it sends none; made up in a test sign-in. */
  name: string;
  imageUrl: string | null;
  /** Place in ALLOWED_EMAILS, from 0 to 3; not stored. */
  listPosition: number;
};

async function readSession(auth: Auth, requestHeaders: Headers) {
  try {
    return await auth.api.getSession({ headers: requestHeaders });
  } catch {
    logEvent("warn", "session_unreadable");
    return null;
  }
}

/** Who this browser's Google session says it is, or null. */
async function readGoogleIdentity(requestHeaders: Headers) {
  const auth = getAuth();
  if (!auth) return null;
  const session = await readSession(auth, requestHeaders);
  if (!session) return null;
  // The original sign-in: sessions are never renewed (createAuth).
  const signedInAt = new Date(session.session.createdAt);
  return { ...session.user, signedInAt };
}

/**
 * The check every protected page and route calls. It verifies the session (or,
 * in local development, the test cookie), the verified flag and the list each
 * time, then finds or creates the friend's record. Null means not signed in;
 * FriendRecordUnavailableError means signed in, but the database failed.
 */
export async function getSignedInFriend(): Promise<SignedInFriend | null> {
  // Read first: it keeps every caller out of static rendering.
  const requestHeaders = await headers();
  const identity =
    (await readTestIdentity()) ?? (await readGoogleIdentity(requestHeaders));
  if (!identity || !isAllowedFriend(identity)) return null;
  const { id, email, name, imageUrl } = await recordFriend(identity);
  const listPosition = findListPosition(email);
  return { id, email, name, imageUrl, listPosition };
}
