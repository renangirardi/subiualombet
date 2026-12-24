// The Feature Brief's edge cases that involve the record, through the same
// seams as testSignIn.db.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { getDb } from "@/lib/db/getDb";
import { messages } from "@/lib/messages/messages";
import { jar } from "@/testing/fakeNextRequest";
import {
  onDay,
  onlyRecord,
  records,
  useBrowser,
} from "@/testing/friendRecords.harness";
import {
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
} from "@/testing/testSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { signOutAction } from "./authActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

describe.skipIf(!testDatabaseUrl)("test sign-in: edge cases", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(developmentWithoutGoogle);

  it("treats `Ana@Example.com ` in the list as ana@example.com", async () => {
    vi.stubEnv(
      "ALLOWED_EMAILS",
      LIST.replace("ana@example.com", "Ana@Example.com "),
    );
    expect(offered(await visit())).toEqual(["Ana", "Bia", "Caio", "Duda"]);
    await choose("Ana");
    expect(await getSignedInFriend()).toMatchObject({
      email: "ana@example.com",
      name: "Ana",
    });
  });

  it("shares one record between two browsers, keeping the newer moment", async () => {
    onDay(1);
    await choose("Ana");
    const phone = new Map(jar);
    const first = await getSignedInFriend();
    jar.clear();
    onDay(2);
    await choose("Ana");
    expect((await getSignedInFriend())?.id).toBe(first?.id);
    const after = await onlyRecord();
    expect(after.signedInAt).toEqual(new Date("2026-01-02T00:00:00Z"));
    useBrowser(phone);
    expect((await getSignedInFriend())?.id).toBe(first?.id);
    expect(await onlyRecord()).toEqual(after);
  });

  describe("a database that refuses", () => {
    // Unsafe is needed because `ALTER TABLE` takes no bound parameters, and every
    // statement passed here is a constant of this file.
    const run = (sql: string) => getDb().$executeRawUnsafe(sql);
    let hidden = false;

    afterEach(async () => {
      if (hidden) await run("ALTER TABLE users_hidden RENAME TO users");
      hidden = false;
    });

    it("shows the message and a sign-out button that works", async () => {
      await choose("Ana");
      await run("ALTER TABLE users RENAME TO users_hidden");
      hidden = true;
      await expect(getSignedInFriend()).rejects.toThrow(
        FriendRecordUnavailableError,
      );
      const html = await visit();
      expect(html).toContain(messages.signedIn.unavailable);
      expect(html).toContain(`>${messages.signedIn.signOut}</button>`);
      expect(html).not.toContain(messages.testSignIn.heading);
      expect(logged.join()).toContain("friend_record_failed");
      expect(logged.join()).not.toMatch(/Ana|signedInAt/);

      expect(await redirectOf(signOutAction)).toBe("/");
      expect(jar.size).toBe(0);
      expectSignedOut(await visit(), null);
    });
  });

  it("writes no record for a refused choice", async () => {
    await choose("Eva");
    await visit();
    expect(await records()).toEqual([]);
  });
});
