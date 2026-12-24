import { readAllowedEmails } from "@/lib/config/readAllowedEmails";

/** Reserved for examples (RFC 2606): nobody has a mailbox there. */
const MADE_UP_DOMAIN = "@example.com";

export type TestFriend = { email: string; name: string };

export type TestSignInOffer = {
  friends: TestFriend[];
  /** Why there is no friend to offer. */
  problem: "invalid_list" | "none_made_up" | null;
};

/**
 * Local development only. Write `process.env.NODE_ENV` literally: Next.js fixes
 * that expression when it builds, while other ways of reading the variable see
 * the value the app was started with.
 */
export function isTestSignInEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

export function isMadeUpAddress(email: string): boolean {
  return email.endsWith(MADE_UP_DOMAIN);
}

/** `ana@example.com` is "Ana". */
export function testFriendName(email: string): string {
  const local = email.slice(0, email.indexOf("@"));
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** The made-up friends on the list, in its order; null outside development. */
export function readTestSignInOffer(): TestSignInOffer | null {
  if (!isTestSignInEnabled()) return null;
  const allowed = readAllowedEmails();
  if (!allowed) return { friends: [], problem: "invalid_list" };
  const friends = allowed
    .filter(isMadeUpAddress)
    .map((email) => ({ email, name: testFriendName(email) }));
  return { friends, problem: friends.length ? null : "none_made_up" };
}
