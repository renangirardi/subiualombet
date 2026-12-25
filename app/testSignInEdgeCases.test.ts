// The Feature Brief's edge cases that need no record: refused choices and
// cookies, the cookie itself, sign-out and the logs. No query may be made.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { TEST_COOKIE } from "@/lib/auth/testCookie";
import { getDb } from "@/lib/db/getDb";
import { messages } from "@/lib/messages/messages";
import { jar } from "@/testing/fakeNextRequest";
import {
  alertOf,
  expectSignedOut,
  LIST,
  logged,
  redirectOf,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import {
  choose,
  developmentWithoutGoogle,
  offered,
  REFUSED,
  writeByHand,
} from "@/testing/testSignIn.harness";
import nextConfig from "../next.config";
import { signOutAction, testSignInAction } from "./authActions";

/** Every cookie the server wrote, with its attributes. */
const written = vi.hoisted(
  () => [] as { name: string; value: string; options: unknown }[],
);

async function recordingHeaders() {
  const fake = await import("@/testing/fakeNextRequest");
  return {
    headers: fake.headers,
    cookies: async () => {
      const store = await fake.cookies();
      return {
        get: store.get,
        set(name: string, value: string, options?: { maxAge?: number }) {
          written.push({ name, value, options });
          store.set(name, value, options);
        },
      };
    },
  };
}
// Both names are one module, so both get the same stand-in.
vi.mock("next/headers", () => recordingHeaders());
vi.mock("next/headers.js", () => recordingHeaders());
vi.mock("@/lib/db/getDb", () => ({ getDb: vi.fn() }));
// Lets a cookie be accepted without a database.
vi.mock(
  "@/lib/db/saveFriendSignIn",
  () => import("@/testing/fakeSaveFriendSignIn"),
);
vi.mock("./readDraftState", () => import("@/testing/fakeReadDraftState"));

const EMAIL = "ana@example.com";
const PAST = "2025-12-31T00:00:00.000Z";
const content = (email: unknown, signedInAt: unknown = PAST) =>
  JSON.stringify({ email, signedInAt });

setUpSignInWorld();
beforeEach(() => {
  developmentWithoutGoogle();
  written.length = 0;
  vi.mocked(getDb).mockClear();
});

describe("a choice that is missing, unknown or altered", () => {
  async function expectRefused(location: string): Promise<void> {
    expect(location).toBe(REFUSED);
    expect(written).toEqual([]);
    expect(jar.size).toBe(0);
    const html = await visit(location);
    expectSignedOut(html, messages.signIn.notices.failed);
    expect(getDb).not.toHaveBeenCalled();
  }

  it.each([
    ["empty", ""],
    ["unknown", "Eva"],
    ["in other capitals", "ana"],
    ["with a space", "Ana "],
    ["an address", EMAIL],
    ["a file", new Blob(["Ana"])],
    ["a script", "<script>alert(1)</script>"],
  ])(
    "refuses a value that is %s, showing and logging none",
    async (_, value) => {
      await expectRefused(await choose(value));
      expect(logged).toEqual([expect.stringContaining("test_sign_in_refused")]);
      expect(logged[0]).not.toMatch(/ana|Ana|Eva|script|@/);
    },
  );

  it.each<[string, unknown]>([
    ["no value", new FormData()],
    ["nothing", undefined],
    ["null", null],
    ["a plain object", { friend: "Ana", get: () => "Ana" }],
    ["a string", "Ana"],
    ["URL parameters", new URLSearchParams({ friend: "Ana" })],
  ])("refuses the action called directly with %s", async (_, data) => {
    await expectRefused(
      await redirectOf(() => testSignInAction(data as FormData)),
    );
  });

  it("leaves a browser that is already signed in as it was", async () => {
    await choose("Ana");
    const before = new Map(jar);
    expect(await choose("Eva")).toBe(REFUSED);
    expect(new Map(jar)).toEqual(before);
  });
});

describe("domains that only look like example.com", () => {
  const LOOKALIKES = [
    "ana@example.com.br",
    "ana@sub.example.com",
    "ana@notexample.com",
    "ana@example.co",
  ];

  it.each(LOOKALIKES)("neither offers nor accepts %s", async (email) => {
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(EMAIL, email));
    expect(offered(await visit())).toEqual(["Bia", "Caio", "Duda"]);
    expect(await choose("Ana")).toBe(REFUSED);
    writeByHand(content(email));
    expect(await getSignedInFriend()).toBeNull();
    expect(getDb).not.toHaveBeenCalled();
  });
});

describe("a cookie written or altered by hand", () => {
  it("is accepted when well formed, the control of the cases below", async () => {
    writeByHand(content(EMAIL));
    expect((await getSignedInFriend())?.email).toBe(EMAIL);
  });

  it("is accepted when its moment is exactly now", async () => {
    writeByHand(content(EMAIL, new Date().toISOString()));
    expect((await getSignedInFriend())?.email).toBe(EMAIL);
  });

  it.each([
    ["is empty", ""],
    ["is not JSON", "ana"],
    ["is cut short", content(EMAIL).slice(0, -5)],
    ["holds null", "null"],
    ["holds a number", "7"],
    ["holds a list", JSON.stringify([EMAIL, PAST])],
    ["has no address", JSON.stringify({ signedInAt: PAST })],
    ["has no moment", JSON.stringify({ email: EMAIL })],
    ["has a number as address", content(7)],
    ["has a list as address", content([EMAIL])],
    ["has an unlisted address", content("eva@example.com")],
    ["has a number as moment", content(EMAIL, 0)],
    ["has a null moment", content(EMAIL, null)],
    ["has a date without time", content(EMAIL, "2025-12-31")],
    ["has an impossible date", content(EMAIL, "2025-02-30T00:00:00Z")],
    ["has a word as moment", content(EMAIL, "yesterday")],
    // The harness's clock is at 2026-01-01T00:00:00Z.
    ["is one millisecond ahead", content(EMAIL, "2026-01-01T00:00:00.001Z")],
    ["is years ahead", content(EMAIL, "2036-01-01T00:00:00Z")],
  ])("shows the signed-out page when it %s", async (_, text) => {
    writeByHand(text);
    expect(await getSignedInFriend()).toBeNull();
    const html = await visit();
    expectSignedOut(html, null);
    expect(alertOf(html)).toBeNull();
    expect(getDb).not.toHaveBeenCalled();
  });

  it.each([
    ["is missing", ""],
    ["has three addresses", LIST.split(",").slice(1).join()],
  ])("ends every test sign-in while the list %s", async (_, list) => {
    await choose("Bia");
    expect(await getSignedInFriend()).not.toBeNull();
    vi.stubEnv("ALLOWED_EMAILS", list);
    expect(await getSignedInFriend()).toBeNull();
    expectSignedOut(await visit(), null);
  });
});

describe("the cookie itself", () => {
  it("is HTTP-only, SameSite=Lax and dropped after 30 days", async () => {
    await choose("Ana");
    expect(written.at(-1)).toEqual({
      name: TEST_COOKIE,
      value: content(EMAIL, "2026-01-01T00:00:00.000Z"),
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      },
    });
  });
});

describe("sign-out of a test sign-in", () => {
  it.each(["without", "with"])("ends it %s Google configured", async (how) => {
    if (how === "with") {
      vi.stubEnv(
        "BETTER_AUTH_SECRET",
        "test-only-secret-0123456789-abcdefghij",
      );
      vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
      vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
    }
    await choose("Ana");
    expect(await getSignedInFriend()).not.toBeNull();
    expect(await redirectOf(signOutAction)).toBe("/");
    expect(jar.size).toBe(0);
    expectSignedOut(await visit(), null);
  });

  it("does nothing harmful in a browser that is signed in as nobody", async () => {
    expect(await redirectOf(signOutAction)).toBe("/");
    expect(jar.size).toBe(0);
  });
});

describe("logs", () => {
  it("name no friend and quote no cookie through a whole visit", async () => {
    await choose("Ana");
    await visit();
    await choose("Bia");
    await redirectOf(signOutAction);
    writeByHand(content("Caio-secreto"));
    await visit();
    vi.stubEnv("ALLOWED_EMAILS", "");
    writeByHand(content(EMAIL));
    await visit();
    // The control: something was logged.
    expect(logged.join()).toContain("allowed_emails_invalid");
    expect(logged.join()).not.toMatch(/@|Ana|Bia|Caio|signedInAt|2025|example/);
  });
});

describe("a development build", () => {
  it("stays impossible: allowDevelopmentBuild is unset", () => {
    expect(nextConfig).not.toHaveProperty("experimental.allowDevelopmentBuild");
  });
});
