import { headers } from "next/headers";
import { getAuth } from "./getAuth";
import { clearTestCookie } from "./testSession";

/**
 * Removes the sign-in cookies of this browser: Google's session and, in local
 * development, the test one. Safe without a session. Call it from a server
 * action only, because it sets cookies.
 */
export async function endSession(): Promise<void> {
  const requestHeaders = await headers();
  await clearTestCookie();
  await getAuth()?.api.signOut({ headers: requestHeaders });
}
