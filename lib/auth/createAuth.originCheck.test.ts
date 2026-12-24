// Better Auth skips its origin check when NODE_ENV is "test" or TEST is set,
// so the other suites run without it. This file runs the app's configuration
// with the check on. It is a file of its own because the library reads NODE_ENV
// once, when first imported: nothing here may import it statically.
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  Cookies,
  fakeGoogleTokens,
  ORIGIN,
  signInThroughGoogle,
} from "@/testing/fakeGoogle";
import type { Auth } from "./createAuth";

const OUTSIDE = "https://evil.example.com";
const env = {
  BETTER_AUTH_SECRET: "test-only-secret-0123456789-abcdefghijklmnop",
  BETTER_AUTH_URL: ORIGIN,
  GOOGLE_CLIENT_ID: "fake-client-id",
  GOOGLE_CLIENT_SECRET: "fake-client-secret",
};
const ana = { email: "ana@example.com", email_verified: true };
const START = {
  provider: "google",
  callbackURL: "/",
  errorCallbackURL: "/",
};

let auth: Auth;

/** What the library reads to decide whether it is under test. */
function stubProductionEnv() {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TEST", "");
  vi.stubEnv("BETTER_AUTH_TRUSTED_ORIGINS", "");
}

// The first load of the library can outlast the default limit on a slow or
// busy machine. It happens here, under production settings, with its own limit.
beforeAll(async () => {
  stubProductionEnv();
  await import("./createAuth");
}, 60_000);

beforeEach(async () => {
  // The library limits sign-in starts in production; this empties its counter.
  vi.resetModules();
  stubProductionEnv();
  vi.stubEnv(
    "ALLOWED_EMAILS",
    "ana@example.com,bia@example.com,caio@example.com,duda@example.com",
  );
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation(() => {});
  }
  const { createAuth } = await import("./createAuth");
  auth = createAuth(env);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function send(path: string, body: object, headers: Record<string, string>) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

async function expectRefused(response: Response, code: string) {
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code });
  expect(response.headers.getSetCookie()).toEqual([]);
}

describe("createAuth: origin check switched on", () => {
  // Without this, a library change could turn the refusals below into no test.
  it("runs with the library's test-mode skip off", async () => {
    expect((await auth.$context).skipOriginCheck).toBe(false);
  });

  it("starts sign-in for the app's own origin", async () => {
    const response = await send("/sign-in/social", START, { origin: ORIGIN });
    expect(response.status).toBe(200);
  });

  it("refuses a sign-in start from a foreign origin", async () => {
    const response = await send("/sign-in/social", START, {
      origin: OUTSIDE,
      cookie: "any=value",
    });
    await expectRefused(response, "INVALID_ORIGIN");
  });

  it("refuses a sign-out from a foreign origin", async () => {
    const { cookies } = await signInThroughGoogle(auth, ana);
    const response = await send(
      "/sign-out",
      {},
      { origin: OUTSIDE, cookie: cookies.header() },
    );
    await expectRefused(response, "INVALID_ORIGIN");
  });

  it("accepts a sign-out from the app's own origin", async () => {
    const { cookies } = await signInThroughGoogle(auth, ana);
    const response = await send(
      "/sign-out",
      {},
      { origin: ORIGIN, cookie: cookies.header() },
    );
    expect(response.status).toBe(200);
  });
});

describe("createAuth: no redirect out of the app", () => {
  it.each([
    ["callbackURL", OUTSIDE, "INVALID_CALLBACK_URL"],
    ["callbackURL", "//evil.example.com", "INVALID_CALLBACK_URL"],
    ["errorCallbackURL", OUTSIDE, "INVALID_ERROR_CALLBACK_URL"],
    ["newUserCallbackURL", OUTSIDE, "INVALID_NEW_USER_CALLBACK_URL"],
  ])("refuses the outside %s %s", async (name, url, code) => {
    const body = { ...START, [name]: url };
    const response = await send("/sign-in/social", body, { origin: ORIGIN });
    await expectRefused(response, code);
  });

  it.each([
    ["a sign-in that succeeds", "code=fake", "/"],
    ["a cancelled one", "error=access_denied", "/?error=access_denied"],
  ])("ignores addresses added to the callback of %s", async (_, q, target) => {
    const start = await send("/sign-in/social", START, { origin: ORIGIN });
    const cookies = new Cookies();
    cookies.take(start);
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get("state");
    fakeGoogleTokens(ana);
    const added = ["callbackURL", "errorCallbackURL", "redirectTo"]
      .map((name) => `${name}=${encodeURIComponent(OUTSIDE)}`)
      .join("&");
    const response = await auth.handler(
      new Request(
        `${ORIGIN}/api/auth/callback/google?${q}&state=${state}&${added}`,
        { headers: { cookie: cookies.header() } },
      ),
    );
    expect(response.headers.get("location")).toBe(target);
  });

  it("sends a forged state to /, whatever address comes with it", async () => {
    const response = await auth.handler(
      new Request(
        `${ORIGIN}/api/auth/callback/google?code=fake&state=forged` +
          `&callbackURL=${encodeURIComponent(OUTSIDE)}`,
      ),
    );
    const location = new URL(response.headers.get("location") ?? "", ORIGIN);
    expect(location.origin).toBe(ORIGIN);
    expect(location.pathname).toBe("/");
    expect(response.headers.getSetCookie().join()).not.toContain("session");
  });
});
