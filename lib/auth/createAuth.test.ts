import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Cookies,
  ORIGIN,
  post,
  signInThroughGoogle,
} from "@/testing/fakeGoogle";
import { createAuth } from "./createAuth";

const DAY = 24 * 60 * 60 * 1000;
const env = {
  BETTER_AUTH_SECRET: "test-only-secret-0123456789-abcdefghijklmnop",
  BETTER_AUTH_URL: ORIGIN,
  GOOGLE_CLIENT_ID: "fake-client-id",
  GOOGLE_CLIENT_SECRET: "fake-client-secret",
};
const ana = { email: "ana@example.com", email_verified: true, name: "Ana" };

function sessionOf(auth: ReturnType<typeof createAuth>, cookies: Cookies) {
  return auth.api.getSession({
    headers: new Headers({ cookie: cookies.header() }),
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  vi.stubEnv(
    "ALLOWED_EMAILS",
    "ana@example.com,bia@example.com,caio@example.com,duda@example.com",
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("createAuth: who gets in", () => {
  it("signs a listed friend in, the first and a later time", async () => {
    const auth = createAuth(env);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { cookies, callback, google } = await signInThroughGoogle(
        auth,
        ana,
      );
      expect(callback.headers.get("location")).toBe("/");
      expect((await sessionOf(auth, cookies))?.user.name).toBe("Ana");
      expect(google.searchParams.get("scope")?.split(" ").sort()).toEqual([
        "email",
        "openid",
        "profile",
      ]);
    }
  });

  it.each([
    { email: "eva@example.com", email_verified: true },
    { email: "ana@example.com", email_verified: false },
  ])("refuses %o, leaving no session cookie", async (profile) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { cookies, callback } = await signInThroughGoogle(
      createAuth(env),
      profile,
    );
    expect(callback.headers.get("location")).toMatch(/^\/\?error=not_on_list/);
    expect(cookies.names().filter((n) => n.includes("session"))).toEqual([]);
  });

  it("keeps no Google token in any cookie", async () => {
    const { cookies } = await signInThroughGoogle(createAuth(env), ana);
    expect(cookies.names().sort()).toEqual([
      "better-auth.session_data",
      "better-auth.session_token",
    ]);
  });
});

describe("createAuth: thirty days from sign-in", () => {
  it.each(["same server", "another server"])(
    "is not renewed by use (%s)",
    async (server) => {
      const first = createAuth(env);
      const { cookies } = await signInThroughGoogle(first, ana);
      const auth = server === "same server" ? first : createAuth(env);
      const signedInAt = Date.now();
      for (const day of [2, 25, 29]) {
        vi.setSystemTime(signedInAt + day * DAY);
        const response = await auth.handler(
          new Request(`${ORIGIN}/api/auth/get-session`, {
            headers: { cookie: cookies.header() },
          }),
        );
        expect(response.headers.getSetCookie()).toEqual([]);
        const body = (await response.json()) as {
          session: { expiresAt: string };
        };
        expect(Date.parse(body.session.expiresAt)).toBe(signedInAt + 30 * DAY);
      }
      vi.setSystemTime(signedInAt + 30 * DAY + 1000);
      expect(await sessionOf(auth, cookies)).toBeNull();
    },
  );

  it("is not renewed by reading past the cookie cache", async () => {
    const auth = createAuth(env);
    const { cookies } = await signInThroughGoogle(auth, ana);
    const signedInAt = Date.now();
    vi.setSystemTime(signedInAt + 25 * DAY);
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: cookies.header() }),
      query: { disableCookieCache: true },
    });
    expect(session?.session.expiresAt.getTime()).toBe(signedInAt + 30 * DAY);
  });
});

describe("createAuth: no other way in", () => {
  it("has no /update-user", async () => {
    const auth = createAuth(env);
    const { cookies } = await signInThroughGoogle(auth, ana);
    const response = await auth.handler(
      post("/update-user", { name: "Other" }, cookies),
    );
    expect(response.status).toBe(404);
    expect((await sessionOf(auth, cookies))?.user.name).toBe("Ana");
  });

  it("does not reissue the cookie through /update-session", async () => {
    const auth = createAuth(env);
    const { cookies } = await signInThroughGoogle(auth, ana);
    vi.setSystemTime(Date.now() + 25 * DAY);
    const response = await auth.handler(
      post("/update-session", { expiresAt: "2030-01-01" }, cookies),
    );
    expect(response.status).toBe(400);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses a Google ID token sent to the API", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await createAuth(env).handler(
      post("/sign-in/social", {
        provider: "google",
        idToken: { token: "a.b.c" },
      }),
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      code: "ID_TOKEN_NOT_SUPPORTED",
    });
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
