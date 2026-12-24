import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ORIGIN } from "@/testing/fakeGoogle";
import { getAuth } from "./getAuth";
import { startGoogleSignIn } from "./startGoogleSignIn";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-0123456789-abcdefghij");
  vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("startGoogleSignIn", () => {
  it("starts at Google", async () => {
    expect(await startGoogleSignIn()).toContain("accounts.google.com");
  });

  it("fails with the general error when the library throws", async () => {
    const auth = getAuth();
    if (!auth) throw new Error("not configured");
    vi.spyOn(auth.api, "signInSocial").mockRejectedValue(new Error("broken"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await startGoogleSignIn()).toBe("/?error=sign_in_failed");
  });

  it("fails with the general error where not configured", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(await startGoogleSignIn()).toBe("/?error=sign_in_failed");
  });
});
