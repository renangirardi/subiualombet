// Drives the real sign-in from a browser's side. The test file that imports
// this mocks `next/headers` with `@/testing/fakeNextRequest`.
import { inspect } from "node:util";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import {
  fakeGoogleTokens,
  ORIGIN,
  type FakeProfile,
} from "@/testing/fakeGoogle";
import { cookieHeader, jar } from "@/testing/fakeNextRequest";
import { GET } from "@/app/api/auth/callback/google/route";
import { signInAction } from "@/app/authActions";
import HomePage from "@/app/page";

export const DAY = 24 * 60 * 60 * 1000;
export const SECRET = "test-only-secret-0123456789-abcdefghij";
export const FRIENDS = [
  "ana@example.com",
  "bia@example.com",
  "caio@example.com",
  "duda@example.com",
];
export const LIST = FRIENDS.join(",");
export const NAME = "Anastacia Exemplo";
export const ana = {
  email: "ana@example.com",
  email_verified: true,
  name: NAME,
};
export const { notices, button } = messages.signIn;

/** Every line written to the console in this test. */
export const logged: string[] = [];
/** Every cookie value the server has set in this test. */
export const secrets: string[] = [];

export function take(response: Response): void {
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at);
    const value = pair.slice(at + 1);
    if (value) secrets.push(value);
    if (attributes.some((a) => a.trim() === "Max-Age=0")) {
      jar.delete(name);
    } else jar.set(name, value);
  }
}

/** Runs a server action and returns where it redirects the browser. */
export async function redirectOf(action: () => Promise<void>): Promise<string> {
  try {
    await action();
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2];
    throw error;
  }
  throw new Error("the action did not redirect");
}

/** The sign-in button: the action sends the browser to Google. */
export async function pressSignIn(): Promise<URL> {
  return new URL(await redirectOf(signInAction));
}

/** Google sending the browser back; returns where the callback sends it. */
export async function comeBack(query: string): Promise<string> {
  const response = await GET(
    new Request(`${ORIGIN}/api/auth/callback/google?${query}`, {
      headers: { cookie: cookieHeader() },
    }),
  );
  take(response);
  return response.headers.get("location") ?? "";
}

export async function signIn(profile: FakeProfile): Promise<string> {
  fakeGoogleTokens(profile);
  const google = await pressSignIn();
  const state = google.searchParams.get("state") ?? "";
  return comeBack(`code=fake&state=${state}`);
}

/** What `/` shows for this address, as markup. */
export async function visit(location = "/"): Promise<string> {
  const url = new URL(location, ORIGIN);
  expect(url.pathname).toBe("/");
  const values = url.searchParams.getAll("error");
  const error = values.length > 1 ? values : values[0];
  const searchParams = Promise.resolve({ error });
  return renderToStaticMarkup(await HomePage({ searchParams }));
}

export function alertOf(html: string): string | null {
  return /<p role="alert"[^>]*>([^<]*)<\/p>/.exec(html)?.[1] ?? null;
}

export function expectSignedOut(html: string, message: string | null): void {
  expect(html).toContain(`<h1>${messages.appName}</h1>`);
  expect(html).toContain(`>${button}</button>`);
  expect(html).not.toContain(messages.signedIn.signOut);
  expect(alertOf(html)).toBe(message);
}

export function sessionCookies(): string[] {
  return [...jar.keys()].filter((name) => name.includes("session"));
}

/** A fresh browser and fake settings per test, and the log check after it. */
export function setUpSignInWorld(): void {
  beforeEach(() => {
    jar.clear();
    logged.length = 0;
    secrets.length = 0;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
    vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
    vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
    vi.stubEnv("ALLOWED_EMAILS", LIST);
    for (const level of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map((a) => inspect(a, { depth: 8 })).join(" "));
      });
    }
  });

  afterEach(() => {
    // Edge case "Logs": holds after every scenario in this file.
    const lines = logged.join("\n");
    for (const personal of [
      "@example.com",
      "Anastacia",
      "fake-access-token",
      "fake-refresh-token",
      ...secrets.filter((value) => value.length > 16),
      ...[...jar.values()].filter((value) => value.length > 16),
    ]) {
      expect(lines).not.toContain(personal);
    }
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}
