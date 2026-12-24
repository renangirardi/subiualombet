import { cookies } from "next/headers";
import { z } from "zod";
import { normalizeEmail } from "@/lib/config/readAllowedEmails";
import { encodeTestCookie, TEST_COOKIE } from "./testCookie";
import {
  isMadeUpAddress,
  isTestSignInEnabled,
  testFriendName,
} from "./testFriends";

/** 30 x 24 hours, after which the browser drops the cookie. */
const COOKIE_SECONDS = 30 * 24 * 60 * 60;

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
} as const;

const contentSchema = z.object({
  email: z.string().transform(normalizeEmail).pipe(z.email()),
  signedInAt: z.iso.datetime().transform((text) => new Date(text)),
});

function parseContent(value: string) {
  try {
    return contentSchema.safeParse(JSON.parse(value)).data ?? null;
  } catch {
    return null;
  }
}

/**
 * Who this browser's test cookie says it is, or null. Always null outside
 * development. It does not check the list: the caller applies the same rule as
 * for a Google sign-in.
 */
export async function readTestIdentity() {
  if (!isTestSignInEnabled()) return null;
  const value = (await cookies()).get(TEST_COOKIE)?.value;
  const content = value ? parseContent(value) : null;
  if (!content || !isMadeUpAddress(content.email)) return null;
  // A future time would make the record ignore every later sign-in.
  if (content.signedInAt.getTime() > Date.now()) return null;
  return {
    ...content,
    emailVerified: true,
    name: testFriendName(content.email),
    image: null,
  };
}

/** Call it from a server action only, because it sets a cookie. */
export async function writeTestCookie(email: string): Promise<void> {
  if (!isTestSignInEnabled()) return;
  (await cookies()).set(TEST_COOKIE, encodeTestCookie(email, new Date()), {
    ...COOKIE_OPTIONS,
    maxAge: COOKIE_SECONDS,
  });
}

/** Call it from a server action only, because it sets a cookie. */
export async function clearTestCookie(): Promise<void> {
  if (!isTestSignInEnabled()) return;
  (await cookies()).set(TEST_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}
