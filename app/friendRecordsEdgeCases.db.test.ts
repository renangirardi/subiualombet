// The Feature Brief's edge cases that involve the record, through the same
// seams as friendRecords.db.test.ts.
import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { getDb } from "@/lib/db/getDb";
import { messages } from "@/lib/messages/messages";
import {
  newBrowser,
  NEW_PHOTO,
  onDay,
  onlyRecord,
  PHOTO,
  records,
} from "@/testing/friendRecords.harness";
import {
  logged,
  setUpSignInWorld,
  signIn,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

const bare = { email: "ana@example.com", email_verified: true };
const ana = { ...bare, name: "Ana", picture: PHOTO };

describe.skipIf(!testDatabaseUrl)("friend records: edge cases", () => {
  useTestDatabase();
  setUpSignInWorld();

  it("creates the record on the next request of a friend already signed in", async () => {
    await signIn(ana);
    expect(await records()).toEqual([]);
    onDay(10);
    await visit();
    // Dated by the sign-in, not by this request.
    expect((await onlyRecord()).signedInAt).toEqual(
      new Date("2026-01-01T00:00:00Z"),
    );
  });

  // One server instance serves both sign-ins, so the library remembers the first.
  it.each([
    ["no photo", { name: "Ana" }, { name: "Ana", imageUrl: null }],
    ["an empty photo", { ...ana, picture: "" }, { imageUrl: null }],
    ["no name", { picture: PHOTO }, { name: "", imageUrl: PHOTO }],
    ["an empty name", { ...ana, name: "" }, { name: "" }],
    ["a blank name", { ...ana, name: "   " }, { name: "" }],
    ["neither", {}, { name: "", imageUrl: null }],
  ])("replaces the old values when Google sends %s", async (_, now, stored) => {
    await newBrowser(1, ana);
    expect(await getSignedInFriend()).toMatchObject({
      name: "Ana",
      imageUrl: PHOTO,
    });
    await newBrowser(5, { ...bare, ...now });
    expect(await getSignedInFriend()).toMatchObject(stored);
    expect(await onlyRecord()).toMatchObject(stored);
  });

  it("shows a bare greeting and no email with no name and no photo", async () => {
    await signIn(bare);
    const html = await visit();
    expect(html).toContain(`<h1>${messages.signedIn.greeting("")}</h1>`);
    expect(html).toContain(`>${messages.signedIn.signOut}</button>`);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("@");
  });

  it("shows the stored photo, exactly and from any host, and preloads nothing", async () => {
    await signIn({ ...bare, picture: NEW_PHOTO });
    const html = await visit();
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toContain(`src="${NEW_PHOTO.replace("&", "&amp;")}"`);
    expect(html).toContain(`<h1>${messages.signedIn.greeting("")}</h1>`);
    expect(html).not.toContain("<link");
  });

  it.each([
    "http://example.com/a.png",
    "javascript:alert(1)",
    "//example.com/a.png",
  ])("signs in with the photo %s and stores none", async (picture) => {
    await signIn({ ...ana, picture });
    expect(await visit()).not.toContain("<img");
    expect((await onlyRecord()).imageUrl).toBeNull();
  });

  it("keeps two friends with the same name as two records", async () => {
    await newBrowser(1, ana);
    const first = await getSignedInFriend();
    await newBrowser(1, { ...ana, email: "bia@example.com" });
    expect((await getSignedInFriend())?.id).not.toBe(first?.id);
    expect(await records()).toHaveLength(2);
  });

  it("finds the same record whatever the address's capitals", async () => {
    await newBrowser(1, { ...ana, email: "Ana@Example.com" });
    const first = await getSignedInFriend();
    await newBrowser(2, ana);
    expect((await getSignedInFriend())?.id).toBe(first?.id);
    expect((await onlyRecord()).email).toBe("ana@example.com");
  });

  it("adds a second record for an address replaced in the list", async () => {
    await newBrowser(1, ana);
    await getSignedInFriend();
    const [old] = await records();
    vi.stubEnv(
      "ALLOWED_EMAILS",
      "novo@example.com,bia@example.com,caio@example.com,duda@example.com",
    );
    await newBrowser(2, { ...ana, email: "novo@example.com" });
    await getSignedInFriend();
    expect(await records()).toEqual([
      old,
      expect.objectContaining({ email: "novo@example.com" }),
    ]);
  });

  describe("a database that refuses", () => {
    const run = (sql: string) => getDb().$executeRawUnsafe(sql);
    let undo: string | null = null;

    async function breakWith(change: string, back: string): Promise<void> {
      await run(change);
      undo = back;
    }

    async function repair(): Promise<void> {
      if (undo) await run(undo);
      undo = null;
    }

    afterEach(repair);

    async function expectUnavailable(): Promise<void> {
      await expect(getSignedInFriend()).rejects.toThrow(
        FriendRecordUnavailableError,
      );
      const html = await visit();
      expect(html).toContain(messages.signedIn.unavailable);
      expect(html).toContain(`>${messages.signedIn.signOut}</button>`);
      expect(html).not.toContain(messages.signIn.button);
      expect(html).not.toContain("<img");
    }

    it("treats a missing table as unavailable and recovers with the session", async () => {
      await signIn(ana);
      await breakWith(
        "ALTER TABLE users RENAME TO users_hidden",
        "ALTER TABLE users_hidden RENAME TO users",
      );
      await expectUnavailable();
      expect(logged.join()).toContain("friend_record_failed");

      await repair();
      expect(await getSignedInFriend()).toMatchObject({ name: "Ana" });
      expect(await records()).toHaveLength(1);
    });

    // Postgres quotes the whole refused row in its error's detail.
    it("logs none of the values the database's error quotes", async () => {
      await signIn(ana);
      await breakWith(
        "ALTER TABLE users ADD CONSTRAINT refuse_all CHECK (false)",
        "ALTER TABLE users DROP CONSTRAINT refuse_all",
      );
      await expectUnavailable();
      const lines = logged.join("\n");
      expect(lines).toContain("friend_record_failed");
      for (const personal of ["@example.com", PHOTO, "postgres"]) {
        expect(lines).not.toContain(personal);
      }
    });
  });
});
