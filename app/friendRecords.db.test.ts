// The Feature Brief's acceptance criteria 1 to 5, end to end over a real
// Postgres: the real library, check, page and database. Only Google and Next's
// request scope are fake.
import { describe, expect, it, vi } from "vitest";
import { getAuth } from "@/lib/auth/getAuth";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { getDb } from "@/lib/db/getDb";
import { messages } from "@/lib/messages/messages";
import { cookieHeader, jar } from "@/testing/fakeNextRequest";
import {
  newBrowser,
  NEW_PHOTO,
  onDay,
  onlyRecord,
  PHOTO,
  records,
  useBrowser,
} from "@/testing/friendRecords.harness";
import {
  LIST,
  redirectOf,
  setUpSignInWorld,
  signIn,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { signOutAction } from "./authActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
// Every query goes through getDb, so its calls show whether one was made.
vi.mock("@/lib/db/getDb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/getDb")>();
  return { getDb: vi.fn(actual.getDb) };
});

const ana = {
  email: "ana@example.com",
  email_verified: true,
  name: "Ana",
  picture: PHOTO,
};
const laptopAna = { ...ana, name: "Ana Souza", picture: NEW_PHOTO };
const day1Values = { name: "Ana", imageUrl: PHOTO };
const day5Values = { name: "Ana Souza", imageUrl: NEW_PHOTO };

describe.skipIf(!testDatabaseUrl)("friend records", () => {
  useTestDatabase();
  setUpSignInWorld();

  describe("criterion 1: first entry creates the record", () => {
    it("stores Ana's email, name and photo once, and returns them with its id", async () => {
      expect(await records()).toEqual([]);
      await signIn(ana);
      await visit();
      const stored = await onlyRecord();
      expect(stored).toMatchObject({ email: ana.email, ...day1Values });
      expect(await getSignedInFriend()).toEqual({
        id: stored.id,
        email: ana.email,
        ...day1Values,
        listPosition: 0,
      });
    });
  });

  describe("criterion 2: always the same record", () => {
    it("keeps the id after signing out and in again, and on a second browser", async () => {
      await signIn(ana);
      const first = await getSignedInFriend();
      await redirectOf(signOutAction);
      onDay(2);
      await signIn(ana);
      expect((await getSignedInFriend())?.id).toBe(first?.id);
      await newBrowser(3, ana);
      expect((await getSignedInFriend())?.id).toBe(first?.id);
      expect(await records()).toHaveLength(1);
    });

    it("writes nothing when a request repeats with the same session", async () => {
      await signIn(ana);
      await visit();
      const before = await onlyRecord();
      onDay(2);
      await visit();
      await getSignedInFriend();
      expect(await onlyRecord()).toEqual(before);
    });
  });

  describe("criterion 3: the most recent sign-in wins", () => {
    it.each([
      ["before", true],
      ["only after", false],
    ])("the phone's first request comes %s the laptop's", async (_, first) => {
      const phone = await newBrowser(1, ana);
      if (first) expect(await getSignedInFriend()).toMatchObject(day1Values);
      const laptop = await newBrowser(5, laptopAna);
      expect(await getSignedInFriend()).toMatchObject(day5Values);
      const before = await onlyRecord();
      expect(before).toMatchObject(day5Values);

      onDay(6);
      useBrowser(phone);
      expect(await getSignedInFriend()).toMatchObject(day5Values);
      expect(await visit()).toContain(messages.signedIn.greeting("Ana Souza"));
      expect(await onlyRecord()).toEqual(before);
      useBrowser(laptop);
      expect(await getSignedInFriend()).toMatchObject(day5Values);
    });

    it.each([
      ["old session first", false],
      ["new session first", true],
    ])("both sessions at once, %s, keep the newer", async (_, newFirst) => {
      const phone = await newBrowser(1, ana);
      const laptop = await newBrowser(5, laptopAna);
      const order = newFirst ? [laptop, phone] : [phone, laptop];
      // The check reads the cookies as soon as it is called.
      await Promise.all(
        order.map((browser) => {
          useBrowser(browser);
          return getSignedInFriend();
        }),
      );
      expect(await onlyRecord()).toMatchObject(day5Values);
    });

    it("moves only the sign-in time forward when name and photo are the same", async () => {
      await newBrowser(1, ana);
      await getSignedInFriend();
      const day1 = await onlyRecord();
      const between = await newBrowser(3, { ...ana, name: "Between" });
      await newBrowser(5, ana);
      await getSignedInFriend();
      const day5 = await onlyRecord();
      expect(day5).toEqual({
        ...day1,
        signedInAt: new Date("2026-01-05T00:00:00Z"),
        updatedAt: expect.any(Date),
      });
      useBrowser(between);
      expect(await getSignedInFriend()).toMatchObject(day1Values);
      expect(await onlyRecord()).toEqual(day5);
    });
  });

  describe("criterion 4: nobody else is recorded", () => {
    async function expectNoQuery(): Promise<void> {
      vi.mocked(getDb).mockClear();
      expect(await getSignedInFriend()).toBeNull();
      await visit();
      expect(getDb).not.toHaveBeenCalled();
    }

    it("makes no query for a signed-out visitor", async () => {
      await expectNoQuery();
      expect(await records()).toEqual([]);
    });

    it.each([
      ["an unlisted address", { ...ana, email: "eva@example.com" }],
      ["an unverified address", { ...ana, email_verified: false }],
    ])("makes no query and no record for %s", async (_, profile) => {
      await signIn(profile);
      await expectNoQuery();
      expect(await records()).toEqual([]);
    });

    it("makes no query for a session that is not verified", async () => {
      await signIn(ana);
      const auth = getAuth()!;
      const real = await auth.api.getSession({
        headers: new Headers({ cookie: cookieHeader() }),
      });
      vi.spyOn(auth.api, "getSession").mockResolvedValue({
        ...real!,
        user: { ...real!.user, emailVerified: false },
      });
      await expectNoQuery();
      expect(await records()).toEqual([]);
    });

    it("leaves a removed friend's record alone and gives back the same id", async () => {
      await signIn(ana);
      const friend = await getSignedInFriend();
      const before = await onlyRecord();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace("ana@", "eva@"));
      onDay(2);
      await expectNoQuery();
      // Nor does a later sign-in, which is refused.
      jar.clear();
      await signIn(laptopAna);
      await expectNoQuery();
      expect(await onlyRecord()).toEqual(before);

      vi.stubEnv("ALLOWED_EMAILS", LIST);
      await signIn(ana);
      expect((await getSignedInFriend())?.id).toBe(friend?.id);
    });
  });

  describe("criterion 5: simultaneous first requests", () => {
    it("gives ten requests at once the same id and one record", async () => {
      await signIn(ana);
      const friends = await Promise.all(
        Array.from({ length: 10 }, () => getSignedInFriend()),
      );
      const stored = await onlyRecord();
      expect(friends.map((friend) => friend?.id)).toEqual(
        Array.from({ length: 10 }, () => stored.id),
      );
    });
  });
});
