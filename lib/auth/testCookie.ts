// The cookie of the test sign-in. No imports: scripts/checkPublishedApp.mjs
// loads this file with plain Node, to send the built app the real thing.
export const TEST_COOKIE = "test_sign_in";

/** Unsigned on purpose: published apps ignore it, so it guards nothing. */
export function encodeTestCookie(email: string, signedInAt: Date): string {
  return JSON.stringify({ email, signedInAt: signedInAt.toISOString() });
}
