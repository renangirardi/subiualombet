import { headers } from "next/headers";
import { getAuth } from "./getAuth";

/**
 * Removes the session cookies of this browser. Safe without a session. Call it
 * from a server action only, because it sets cookies.
 */
export async function endSession(): Promise<void> {
  const requestHeaders = await headers();
  await getAuth()?.api.signOut({ headers: requestHeaders });
}
