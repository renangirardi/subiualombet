import { logEvent } from "@/lib/logging/logEvent";
import { endSession } from "./endSession";
import { readTestSignInOffer } from "./testFriends";
import { writeTestCookie } from "./testSession";

/**
 * Signs this browser in as the made-up friend of that name, ending any other
 * sign-in. Returns where to send the browser: `/`, with the general error when
 * refused. Call it from a server action only, because it sets cookies.
 */
export async function startTestSignIn(choice: unknown): Promise<string> {
  const friend = readTestSignInOffer()?.friends.find(
    ({ name }) => name === choice,
  );
  if (!friend) {
    // The value received is never logged.
    logEvent("warn", "test_sign_in_refused");
    return "/?error=sign_in_failed";
  }
  await endSession();
  await writeTestCookie(friend.email);
  return "/";
}
