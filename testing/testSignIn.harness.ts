// Drives the test sign-in from a browser's side. Used with
// `@/testing/googleSignIn.harness`, by files that mock `next/headers`.
import { vi } from "vitest";
import { testSignInAction } from "@/app/authActions";
import { TEST_COOKIE } from "@/lib/auth/testCookie";
import { jar } from "@/testing/fakeNextRequest";
import { redirectOf } from "@/testing/googleSignIn.harness";

export const REFUSED = "/?error=sign_in_failed";

/** Local development, with no Google or Better Auth variable set. */
export function developmentWithoutGoogle(): void {
  vi.stubEnv("NODE_ENV", "development");
  for (const name of [
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ]) {
    vi.stubEnv(name, "");
  }
}

/** A made-up friend's button: returns where the action sends the browser. */
export function choose(value: string | Blob): Promise<string> {
  const data = new FormData();
  data.set("friend", value);
  return redirectOf(() => testSignInAction(data));
}

/** Puts a test cookie holding this text in the browser, as if written by hand. */
export function writeByHand(text: string): void {
  jar.set(TEST_COOKIE, encodeURIComponent(text));
}

/** The names on the made-up friends' buttons, in the order of the page. */
export function offered(html: string): string[] {
  return [...html.matchAll(/<button[^>]*name="friend"[^>]*>/g)].map(
    ([tag]) => /value="([^"]*)"/.exec(tag)?.[1] ?? "",
  );
}
