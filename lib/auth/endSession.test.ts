import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ORIGIN, signInThroughGoogle } from "@/testing/fakeGoogle";
import { cookieHeader, jar } from "@/testing/fakeNextRequest";
import { endSession } from "./endSession";
import { getAuth } from "./getAuth";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

/** Signs a listed friend in and leaves the cookies in the fake browser. */
async function signIn() {
  const auth = getAuth();
  if (!auth) throw new Error("not configured");
  const { cookies } = await signInThroughGoogle(auth, {
    email: "ana@example.com",
    email_verified: true,
  });
  for (const pair of cookies.header().split("; ")) {
    const at = pair.indexOf("=");
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
}

beforeEach(() => {
  jar.clear();
  vi.stubEnv(
    "ALLOWED_EMAILS",
    "ana@example.com,bia@example.com,caio@example.com,duda@example.com",
  );
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-0123456789-abcdefghij");
  vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("endSession", () => {
  it("removes the session cookies of a signed-in browser", async () => {
    await signIn();
    expect([...jar.keys()].sort()).toEqual([
      "better-auth.session_data",
      "better-auth.session_token",
    ]);
    await endSession();
    expect(cookieHeader()).toBe("");
  });

  it("ends the session without failing when there is none", async () => {
    await expect(endSession()).resolves.toBeUndefined();
  });

  it("does not fail where sign-in is not configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    await expect(endSession()).resolves.toBeUndefined();
  });
});
