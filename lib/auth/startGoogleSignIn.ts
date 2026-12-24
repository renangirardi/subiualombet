import { headers } from "next/headers";
import { logEvent } from "@/lib/logging/logEvent";
import { getAuth } from "./getAuth";

const FAILED = "/?error=sign_in_failed";

/**
 * Returns the address to send the browser to: Google's, or `/` with the general
 * error. Call it from a server action only, because it sets a cookie.
 */
export async function startGoogleSignIn(): Promise<string> {
  const requestHeaders = await headers();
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
