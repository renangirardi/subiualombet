// The Feature Brief's acceptance criteria, end to end over a real Postgres: the
// real check, server actions, page and database. Only Google and Next's request
// scope are fake. Criterion 1 is in testSignInPage.test.tsx; the built app's
// half of criterion 4 is scripts/checkPublishedApp.mjs, which CI runs.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { TEST_COOKIE } from "@/lib/auth/testCookie";
import { getDb } from "@/lib/db/getDb";
import { messages } from "@/lib/messages/messages";
import { jar } from "@/testing/fakeNextRequest";
import {
  onDay,
  onlyRecord,
  records,
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import {
  comeBack,
  expectSignedOut,
  LIST,
  pressSignIn,
  redirectOf,
  sessionCookies,
  setUpSignInWorld,
  signIn,
  visit,
} from "@/testing/googleSignIn.harness";
import {
  choose,
  developmentWithoutGoogle,
  offered,
  REFUSED,
  writeByHand,
} from "@/testing/testSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { fakeGoogleTokens } from "@/testing/fakeGoogle";
import { signOutAction } from "./authActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
// Every query goes through getDb, so its calls show whether one was made.
vi.mock("@/lib/db/getDb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/getDb")>();
  return { getDb: vi.fn(actual.getDb) };
});

const NAMES = ["Ana", "Bia", "Caio", "Duda"];
const greeting = (name: string) =>
  `<h1>${messages.signedIn.greeting(name)}</h1>`;
const signOutButton = `>${messages.signedIn.signOut}</button>`;

async function newStore(name: string): Promise<Browser> {
  jar.clear();
  expect(await choose(name)).toBe("/");
  return new Map(jar);
}

async function expectNoQuery(): Promise<void> {
  vi.mocked(getDb).mockClear();
  expect(await getSignedInFriend()).toBeNull();
  await visit();
  expect(getDb).not.toHaveBeenCalled();
}

describe.skipIf(!testDatabaseUrl)("test sign-in", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(developmentWithoutGoogle);

  describe("criterion 2: entering as a made-up friend", () => {
    it("greets Ana and keeps one record, the same after signing in again", async () => {
      onDay(1);
      expect(await choose("Ana")).toBe("/");
      // The record carries the moment of the choice, not of the next request.
      onDay(2);
      const html = await visit();
      expect(html).toContain(greeting("Ana"));
      expect(html).toContain(signOutButton);
      const first = await onlyRecord();
      expect(first).toMatchObject({
        email: "ana@example.com",
        name: "Ana",
        imageUrl: null,
        signedInAt: new Date("2026-01-01T00:00:00Z"),
      });
      expect((await getSignedInFriend())?.id).toBe(first.id);

      onDay(3);
      await visit();
      expect(await onlyRecord()).toEqual(first);

      expect(await redirectOf(signOutAction)).toBe("/");
      expect(jar.size).toBe(0);
      expectSignedOut(await visit(), null);
      onDay(4);
      await choose("Ana");
      expect((await getSignedInFriend())?.id).toBe(first.id);
      expect(await onlyRecord()).toEqual({
        ...first,
        signedInAt: new Date("2026-01-04T00:00:00Z"),
        updatedAt: expect.any(Date),
      });
    });
  });

  describe("criterion 3: four friends at once", () => {
    it("keeps four stores apart, through a sign-out and a change of friend", async () => {
      const stores: Browser[] = [];
      for (const name of NAMES) stores.push(await newStore(name));
      const ids: string[] = [];
      for (const store of stores) {
        switchTo(store);
        ids.push((await getSignedInFriend())!.id);
      }
      expect(new Set(ids).size).toBe(4);
      for (const [index, store] of stores.entries()) {
        switchTo(store);
        expect(await visit()).toContain(greeting(NAMES[index]));
        expect((await getSignedInFriend())?.id).toBe(ids[index]);
      }

      switchTo(stores[3]);
      await redirectOf(signOutAction);
      expect(await getSignedInFriend()).toBeNull();
      for (const index of [0, 1, 2]) {
        switchTo(stores[index]);
        expect((await getSignedInFriend())?.id).toBe(ids[index]);
      }

      switchTo(stores[0]);
      await choose("Bia");
      expect((await getSignedInFriend())?.id).toBe(ids[1]);
      expect(await records()).toHaveLength(4);
    });
  });

  describe("criterion 4: refused by the published app", () => {
    it.each([
      ["production", "production"],
      ["test", "test"],
      ["unset", undefined],
    ])(
      "with NODE_ENV %s, offers, sets and accepts nothing, with no query",
      async (_, value) => {
        const store = await newStore("Ana");
        // The control: the same cookie is accepted in development.
        expect((await getSignedInFriend())?.email).toBe("ana@example.com");
        const before = await records();
        vi.stubEnv("NODE_ENV", value);
        expect(process.env.NODE_ENV).toBe(value);
        await expectNoQuery();
        const html = await visit();
        expectSignedOut(html, null);
        expect(html).not.toContain(messages.testSignIn.heading);
        expect(offered(html)).toEqual([]);

        vi.mocked(getDb).mockClear();
        expect(await choose("Ana")).toBe(REFUSED);
        expect(new Map(jar)).toEqual(store);
        jar.clear();
        expect(await choose("Bia")).toBe(REFUSED);
        expect(jar.size).toBe(0);
        expect(getDb).not.toHaveBeenCalled();
        expect(await records()).toEqual(before);
      },
    );
  });

  describe("criterion 5: only made-up friends on the list", () => {
    const WITH_REAL = LIST.replace("caio@example.com", "real@example.org");

    it("offers Ana, Bia and Duda and refuses the real address", async () => {
      vi.stubEnv("ALLOWED_EMAILS", WITH_REAL);
      const html = await visit();
      expect(offered(html)).toEqual(["Ana", "Bia", "Duda"]);
      expect(html).not.toContain("real");
      vi.mocked(getDb).mockClear();
      for (const value of ["real@example.org", "Real", "Caio"]) {
        expect(await choose(value)).toBe(REFUSED);
        expect(jar.size).toBe(0);
      }
      expect(getDb).not.toHaveBeenCalled();
    });

    it("ignores a cookie naming the real address, with no query", async () => {
      vi.stubEnv("ALLOWED_EMAILS", WITH_REAL);
      writeByHand(
        JSON.stringify({
          email: "real@example.org",
          signedInAt: "2025-12-31T00:00:00.000Z",
        }),
      );
      await expectNoQuery();
      expect(await records()).toEqual([]);
    });

    it("ends Ana's test sign-in as soon as her address leaves the list", async () => {
      await choose("Ana");
      expect(await getSignedInFriend()).not.toBeNull();
      const before = await onlyRecord();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace("ana@", "eva@"));
      onDay(2);
      await expectNoQuery();
      expectSignedOut(await visit(), null);
      expect(await onlyRecord()).toEqual(before);
    });
  });

  describe("criterion 6: one identity per browser", () => {
    const bia = {
      email: "bia@example.com",
      email_verified: true,
      name: "Bia Google",
    };

    beforeEach(() => {
      vi.stubEnv(
        "BETTER_AUTH_SECRET",
        "test-only-secret-0123456789-abcdefghij",
      );
      vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
      vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-client-secret");
    });

    async function expectSignedOutForGood(): Promise<void> {
      expect(sessionCookies()).toEqual([]);
      expect(jar.has(TEST_COOKIE)).toBe(false);
      expect(await getSignedInFriend()).toBeNull();
      expectSignedOut(await visit(), null);
    }

    it("replaces the Google session with the chosen made-up friend", async () => {
      await signIn(bia);
      expect(sessionCookies()).not.toEqual([]);
      expect((await getSignedInFriend())?.email).toBe("bia@example.com");
      await choose("Ana");
      expect(sessionCookies()).toEqual([]);
      expect((await getSignedInFriend())?.email).toBe("ana@example.com");
      await redirectOf(signOutAction);
      await expectSignedOutForGood();
    });

    it("replaces the made-up friend when a Google sign-in starts", async () => {
      await choose("Ana");
      expect(jar.has(TEST_COOKIE)).toBe(true);
      onDay(2);
      fakeGoogleTokens(bia);
      const google = await pressSignIn();
      expect(jar.has(TEST_COOKIE)).toBe(false);
      await comeBack(`code=fake&state=${google.searchParams.get("state")}`);
      expect((await getSignedInFriend())?.email).toBe("bia@example.com");
      await redirectOf(signOutAction);
      await expectSignedOutForGood();
    });

    it("removes both at sign-out from a browser that holds both", async () => {
      await signIn(bia);
      // Written by hand: the buttons never leave a browser with both.
      writeByHand(
        JSON.stringify({
          email: "ana@example.com",
          signedInAt: "2025-12-31T00:00:00.000Z",
        }),
      );
      expect(sessionCookies()).not.toEqual([]);
      expect(jar.has(TEST_COOKIE)).toBe(true);
      await redirectOf(signOutAction);
      await expectSignedOutForGood();
    });
  });
});
