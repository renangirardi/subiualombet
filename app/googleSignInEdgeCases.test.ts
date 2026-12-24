// The Feature Brief's edge cases, through the same seams as googleSignIn.test.ts.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { fakeGoogleTokens, ORIGIN } from "@/testing/fakeGoogle";
import { jar } from "@/testing/fakeNextRequest";
import { GET } from "./api/auth/callback/google/route";
import { signInAction } from "./authActions";
import {
  DAY,
  ana,
  notices,
  redirectOf,
  pressSignIn,
  comeBack,
  logged,
  signIn,
  visit,
  alertOf,
  expectSignedOut,
  sessionCookies,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock(
  "@/lib/db/saveFriendSignIn",
  () => import("@/testing/fakeSaveFriendSignIn"),
);
vi.mock("./readDraftState", () => import("@/testing/fakeReadDraftState"));

setUpSignInWorld();

describe("edge cases: sign-in that does not finish", () => {
  it("cancelling at Google says the sign-in was not finished", async () => {
    const google = await pressSignIn();
    const location = await comeBack(
      `error=access_denied&state=${google.searchParams.get("state")}`,
    );
    expect(sessionCookies()).toEqual([]);
    expectSignedOut(await visit(location), notices.cancelled);
  });

  async function expectGeneralFailure(location: string): Promise<void> {
    expect(sessionCookies()).toEqual([]);
    const html = await visit(location);
    expectSignedOut(html, notices.failed);
  }

  it.each([
    [
      "answers with an error",
      async () => new Response("boom", { status: 500 }),
    ],
    ["cannot be reached", async () => Promise.reject(new Error("offline"))],
  ])("Google %s: general message, no session", async (_, fetchFake) => {
    const google = await pressSignIn();
    vi.stubGlobal("fetch", fetchFake);
    await expectGeneralFailure(
      await comeBack(`code=fake&state=${google.searchParams.get("state")}`),
    );
  });

  // The log check after each test is what proves the second half of the name.
  it("Google quoting personal data in its refusal puts none of it in the log", async () => {
    const google = await pressSignIn();
    const body = {
      error: "invalid_grant",
      error_description: "ana@example.com fake-access-token",
    };
    vi.stubGlobal("fetch", async () => Response.json(body, { status: 400 }));
    await expectGeneralFailure(
      await comeBack(`code=fake&state=${google.searchParams.get("state")}`),
    );
    expect(logged).not.toEqual([]);
  });

  it("an invalid callback shows the general message", async () => {
    fakeGoogleTokens(ana);
    await pressSignIn();
    await expectGeneralFailure(await comeBack("code=fake&state=forged"));
  });

  it("an expired callback shows the general message", async () => {
    fakeGoogleTokens(ana);
    const google = await pressSignIn();
    vi.setSystemTime(Date.now() + DAY);
    await expectGeneralFailure(
      await comeBack(`code=fake&state=${google.searchParams.get("state")}`),
    );
  });

  it("without Google credentials `/` loads and sign-in fails generally", async () => {
    vi.resetModules();
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expectSignedOut(await visit(), null);
    const location = await redirectOf(signInAction);
    expectSignedOut(await visit(location), notices.failed);
  });
});

describe("edge cases: the message parameter and the cookie", () => {
  it.each([
    ["/", null],
    ["/?error=", null],
    ["/?error=%3Cb%3Einjected%3C%2Fb%3E", notices.failed],
    ["/?error=not_on_list&error=not_on_list", notices.failed],
  ])("signed out at %s shows only a fixed message", async (url, message) => {
    const html = await visit(url);
    expectSignedOut(html, message);
    expect(html).not.toContain("injected");
  });

  it("keeps a signed-in friend signed in, with no message", async () => {
    await signIn(ana);
    for (const url of ["/?error=not_on_list", "/?error=x&error=y"]) {
      const html = await visit(url);
      expect(html).toContain(messages.signedIn.signOut);
      expect(alertOf(html)).toBeNull();
    }
  });

  function alter(name: string): void {
    const value = jar.get(name)!;
    const at = Math.floor(value.length / 2);
    const other = value[at] === "A" ? "B" : "A";
    jar.set(name, value.slice(0, at) + other + value.slice(at + 1));
  }

  it("treats an altered session token as signed out", async () => {
    await signIn(ana);
    alter("better-auth.session_token");
    expectSignedOut(await visit(), null);
  });

  it("treats altered cookies on a new server as signed out", async () => {
    await signIn(ana);
    vi.resetModules();
    const unaltered = (await import("./page")).default;
    expect(
      renderToStaticMarkup(
        await unaltered({ searchParams: Promise.resolve({}) }),
      ),
    ).toContain(messages.signedIn.signOut);
    alter("better-auth.session_data");
    alter("better-auth.session_token");
    vi.resetModules();
    const fresh = (await import("./page")).default;
    const searchParams = Promise.resolve({});
    expectSignedOut(renderToStaticMarkup(await fresh({ searchParams })), null);
  });

  it("answers 503 on the auth route where sign-in is not configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    const response = await GET(
      new Request(`${ORIGIN}/api/auth/callback/google?code=fake&state=x`),
    );
    expect(response.status).toBe(503);
  });
});
