// Criterion 6, with the real database client pointed at a port nobody serves.
import { describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { messages } from "@/lib/messages/messages";
import {
  ana,
  expectSignedOut,
  logged,
  redirectOf,
  sessionCookies,
  setUpSignInWorld,
  signIn,
  visit,
} from "@/testing/googleSignIn.harness";
import { signOutAction } from "./authActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

const PHOTO = "https://example.com/a.png";
const UNREACHABLE = "postgresql://app:hidden-password@127.0.0.1:1/app";

setUpSignInWorld();

describe("criterion 6: database unavailable", () => {
  async function signInWithoutDatabase(): Promise<void> {
    vi.stubEnv("DATABASE_URL", UNREACHABLE);
    await signIn({ ...ana, picture: PHOTO } as typeof ana);
  }

  it("fails the check distinctly from being signed out", async () => {
    vi.stubEnv("DATABASE_URL", UNREACHABLE);
    expect(await getSignedInFriend()).toBeNull();
    await signInWithoutDatabase();
    await expect(getSignedInFriend()).rejects.toThrow(
      FriendRecordUnavailableError,
    );
  });

  it("shows the message and sign-out only, with no technical detail", async () => {
    await signInWithoutDatabase();
    const html = await visit();
    expect(html).toContain(messages.signedIn.unavailable);
    expect(html).toContain(`>${messages.signedIn.signOut}</button>`);
    expect(html.match(/<button/g)).toHaveLength(1);
    for (const hidden of [
      messages.signIn.button,
      "<img",
      PHOTO,
      "127.0.0.1",
      "ECONN",
      "Prisma",
      ana.name,
      "@",
    ]) {
      expect(html).not.toContain(hidden);
    }
  });

  it("signs out with its button, and the signed-out page still loads", async () => {
    await signInWithoutDatabase();
    await visit();
    expect(await redirectOf(signOutAction)).toBe("/");
    expect(sessionCookies()).toEqual([]);
    expectSignedOut(await visit(), null);
  });

  it("logs the failure without the photo address or connection string", async () => {
    await signInWithoutDatabase();
    await visit();
    const lines = logged.join("\n");
    expect(lines).toContain("friend_record_failed");
    for (const secret of [PHOTO, "hidden-password", "127.0.0.1", "postgres"]) {
      expect(lines).not.toContain(secret);
    }
  });
});
