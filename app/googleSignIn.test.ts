// The Feature Brief's acceptance criteria, end to end: the real library, check,
// server actions, route and page. Only Google and Next's request scope are fake.
import { symmetricDecodeJWT } from "better-auth/crypto";
import { describe, expect, it, vi } from "vitest";
import { getAuth } from "@/lib/auth/getAuth";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { messages } from "@/lib/messages/messages";
import { fakeGoogleTokens, post } from "@/testing/fakeGoogle";
import { cookieHeader, jar } from "@/testing/fakeNextRequest";
import { signOutAction } from "./authActions";
import {
  DAY,
  SECRET,
  FRIENDS,
  LIST,
  NAME,
  ana,
  secrets,
  notices,
  redirectOf,
  pressSignIn,
  comeBack,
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

describe("criterion 1: listed friend enters", () => {
  it("shows the signed-in state on a first and a later sign-in", async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(await signIn(ana)).toBe("/");
      const html = await visit();
      expect(html).toContain(`<h1>${messages.signedIn.greeting(NAME)}</h1>`);
      expect(html).toContain(`>${messages.signedIn.signOut}</button>`);
      expect(alertOf(html)).toBeNull();
      await redirectOf(signOutAction);
    }
  });

  it("matches `Ana@Example.com ` in the list to Google's address", async () => {
    vi.stubEnv(
      "ALLOWED_EMAILS",
      LIST.replace("ana@example.com", " Ana@Example.com "),
    );
    await signIn(ana);
    expect((await getSignedInFriend())?.email).toBe("ana@example.com");
  });

  it("greets neutrally, without the email, when Google sends no name", async () => {
    await signIn({ email: ana.email, email_verified: true });
    const html = await visit();
    expect(html).toContain(`<h1>${messages.signedIn.greeting("")}</h1>`);
    expect(html).not.toContain("@");
  });
});

describe("criterion 2: everyone else is refused", () => {
  const [a, b, c, d] = FRIENDS;
  it.each([
    ["an unlisted address", LIST, { ...ana, email: "eva@example.com" }],
    ["an unverified listed address", LIST, { ...ana, email_verified: false }],
    ["no list", "", ana],
    ["three addresses", [a, b, c].join(), ana],
    ["five addresses", [a, b, c, d, "eva@example.com"].join(), ana],
    ["a repeated address", [a, b, c, " ANA@example.com"].join(), ana],
    ["a badly formatted entry", [a, b, c, "duda"].join(), ana],
  ])("%s: no session, message, button, no address", async (_, list, who) => {
    vi.stubEnv("ALLOWED_EMAILS", list);
    const location = await signIn(who);
    expect(sessionCookies()).toEqual([]);
    const html = await visit(location);
    expectSignedOut(html, notices.refused);
    expect(html).not.toContain("@");
  });

  it("lets a refused person choose another account and enter", async () => {
    await signIn({ ...ana, email: "eva@example.com" });
    fakeGoogleTokens(ana);
    const google = await pressSignIn();
    expect(google.searchParams.get("prompt")).toBe("select_account");
    expect(google.searchParams.get("include_granted_scopes")).not.toBe("true");
    await comeBack(`code=fake&state=${google.searchParams.get("state")}`);
    expect(await getSignedInFriend()).not.toBeNull();
  });
});

describe("criterion 3: thirty days from sign-in", () => {
  it("accepts on day 29 and refuses after 30 days despite that use", async () => {
    await signIn(ana);
    const signedInAt = Date.now();
    vi.setSystemTime(signedInAt + 29 * DAY);
    const cookies = cookieHeader();
    expect(await visit()).toContain(messages.signedIn.signOut);
    expect(await getSignedInFriend()).not.toBeNull();
    expect(cookieHeader()).toBe(cookies);
    vi.setSystemTime(signedInAt + 30 * DAY + 1);
    expect(await getSignedInFriend()).toBeNull();
    expectSignedOut(await visit(), null);
  });
});

describe("criterion 4: checked on every request", () => {
  it("refuses a removed address while its session is still valid", async () => {
    await signIn(ana);
    expect(await getSignedInFriend()).not.toBeNull();
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace("ana@", "eva@"));
    expect(await getSignedInFriend()).toBeNull();
    expectSignedOut(await visit(), null);
    vi.stubEnv("ALLOWED_EMAILS", LIST);
    expect(await getSignedInFriend()).not.toBeNull();
  });

  // Sign-in cannot create such a session, so the library's answer is altered.
  it("refuses a session whose verified flag is not true", async () => {
    await signIn(ana);
    const auth = getAuth()!;
    const real = await auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader() }),
    });
    for (const emailVerified of [false, undefined]) {
      vi.spyOn(auth.api, "getSession").mockResolvedValue({
        ...real!,
        user: { ...real!.user, emailVerified: emailVerified as boolean },
      });
      expect(await getSignedInFriend()).toBeNull();
      expectSignedOut(await visit(), null);
    }
  });
});

describe("criterion 5: sign-out", () => {
  it("removes the session cookie and stays out after a reload", async () => {
    await signIn(ana);
    expect(sessionCookies()).not.toEqual([]);
    expect(await redirectOf(signOutAction)).toBe("/");
    expect(sessionCookies()).toEqual([]);
    expectSignedOut(await visit(), null);
    expectSignedOut(await visit(), null);
  });

  it("ends signed out without an error when pressed twice", async () => {
    await signIn(ana);
    await redirectOf(signOutAction);
    expect(await redirectOf(signOutAction)).toBe("/");
    expectSignedOut(await visit(), null);
  });

  it("ends signed out without an error on an expired session", async () => {
    await signIn(ana);
    vi.setSystemTime(Date.now() + 31 * DAY);
    expect(await redirectOf(signOutAction)).toBe("/");
    expectSignedOut(await visit(), null);
  });
});

describe("criterion 6: no other way in, nothing extra kept", () => {
  it("refuses a listed friend's ID token sent to the API", async () => {
    const idToken = `e30.${Buffer.from(JSON.stringify(ana)).toString("base64url")}.x`;
    const response = await getAuth()!.handler(
      post("/sign-in/social", {
        provider: "google",
        idToken: { token: idToken },
      }),
    );
    expect(response.status).toBe(404);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses /api/auth/update-user and changes nothing", async () => {
    await signIn(ana);
    const before = cookieHeader();
    const request = post("/update-user", { name: "Other" });
    request.headers.set("cookie", before);
    const response = await getAuth()!.handler(request);
    expect(response.status).toBe(404);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect((await getSignedInFriend())?.name).toBe(NAME);
  });

  it("puts no Google token in any cookie, even decrypted", async () => {
    await signIn(ana);
    await signIn(ana);
    const data = await symmetricDecodeJWT(
      decodeURIComponent(jar.get("better-auth.session_data") ?? ""),
      SECRET,
      "better-auth-session",
    );
    expect(data).toHaveProperty("user.email", ana.email);
    const everything = [JSON.stringify(data), ...secrets].join();
    // The fake ID token starts with its encoded header.
    for (const token of [
      "fake-access-token",
      "fake-refresh-token",
      "eyJhbGciOiJSUzI1NiJ9",
    ]) {
      expect(everything).not.toContain(token);
    }
  });

  it("keeps no Google token on the server after a first or later sign-in", async () => {
    const { adapter } = await getAuth()!.$context;
    // A friend this server has not seen, so the first pass creates the account.
    const bia = { ...ana, email: "bia@example.com" };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await signIn(bia);
      const accounts = await adapter.findMany<Record<string, unknown>>({
        model: "account",
      });
      expect(accounts.length).toBeGreaterThan(0);
      for (const account of accounts) {
        expect(account.accessToken ?? null).toBeNull();
        expect(account.refreshToken ?? null).toBeNull();
        expect(account.idToken ?? null).toBeNull();
      }
    }
  });
});
