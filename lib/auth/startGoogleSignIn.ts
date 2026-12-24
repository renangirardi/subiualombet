import { headers } from "next/headers";
import { logEvent } from "@/lib/logging/logEvent";
import { getAuth } from "./getAuth";
import { clearTestCookie } from "./testSession";

const FAILED = "/?error=sign_in_failed";

/**
 * Returns the address to send the browser to: Google's, or `/` with the general
 * error. One browser holds one friend, so a test sign-in ends here. Call it from a
 * server action only, because it sets cookies.
 */
export async function startGoogleSignIn(): Promise<string> {
  const requestHeaders = await headers();
  await clearTestCookie();
  const auth = getAuth();
  if (!auth) {
    logEvent("warn", "sign_in_not_configured");
    return FAILED;
  }
  try {
    const { url } = await auth.api.signInSocial({
      body: { provider: "google", callbackURL: "/", errorCallbackURL: "/" },
      headers: requestHeaders,
    });
    return url ?? FAILED;
  } catch {
    logEvent("error", "sign_in_start_failed");
    return FAILED;
  }
}
