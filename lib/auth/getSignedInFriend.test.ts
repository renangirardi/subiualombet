import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ORIGIN, signInThroughGoogle } from "@/testing/fakeGoogle";
import { getAuth } from "./getAuth";
import { getSignedInFriend } from "./getSignedInFriend";

const request = vi.hoisted(() => ({ cookie: "" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: request.cookie }),
  // The library's cookie plugin writes through this in server actions.
  cookies: async () => ({ set: () => {} }),
}));
vi.mock(
  "@/lib/db/saveFriendSignIn",
  () => import("@/testing/fakeSaveFriendSignIn"),
);

const LIST =
  "Ana@Example.com ,bia@example.com,caio@example.com,duda@example.com";

async function signIn(name?: string) {
  const auth = getAuth();
  if (!auth) throw new Error("not configured");
  const { cookies } = await signInThroughGoogle(auth, {
    email: "ana@example.com",
    email_verified: true,
    name,
  });
  request.cookie = cookies.header();
}

beforeEach(() => {
  request.cookie = "";
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-0123456789-abcdefghij");
  vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
  vi.stubEnv("ALLOWED_EMAILS", LIST);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getSignedInFriend", () => {
  it("returns the listed friend", async () => {
    await signIn("Ana");
    expect(await getSignedInFriend()).toEqual({
      id: expect.any(String),
      email: "ana@example.com",
      name: "Ana",
      imageUrl: null,
      listPosition: 0,
    });
  });

  it("returns an empty name when Google sends none", async () => {
    await signIn();
    expect((await getSignedInFriend())?.name).toBe("");
  });

  it("returns nothing once the address leaves the list", async () => {
    await signIn("Ana");
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace("Ana", "eva"));
    expect(await getSignedInFriend()).toBeNull();
  });

  it("logs an invalid list without any address", async () => {
    await signIn("Ana");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("ALLOWED_EMAILS", "ana@example.com");
    expect(await getSignedInFriend()).toBeNull();
    expect(log.mock.calls.join()).toContain("allowed_emails_invalid");
    expect(log.mock.calls.join()).not.toContain("@");
  });

  it("returns nothing for an altered cookie", async () => {
    request.cookie = "better-auth.session_token=altered.value";
    expect(await getSignedInFriend()).toBeNull();
  });

  it("returns nothing when the session cannot be read", async () => {
    const auth = getAuth();
    if (!auth) throw new Error("not configured");
    vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("broken"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await getSignedInFriend()).toBeNull();
  });

  it("returns nothing where sign-in is not configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect(await getSignedInFriend()).toBeNull();
  });
});
