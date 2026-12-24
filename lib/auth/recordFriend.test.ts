import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "./FriendRecordUnavailableError";
import { recordFriend } from "./recordFriend";

const save = vi.hoisted(() => vi.fn(async (signIn: object) => signIn));
vi.mock("@/lib/db/saveFriendSignIn", () => ({ saveFriendSignIn: save }));

const profile = {
  email: " Ana@Example.com ",
  name: " Ana ",
  signedInAt: new Date("2026-01-01T00:00:00Z"),
};

afterEach(() => vi.restoreAllMocks());

describe("recordFriend", () => {
  it.each([
    ["https://example.com/a.png", "https://example.com/a.png"],
    ["http://example.com/a.png", null],
    ["data:image/png;base64,AAAA", null],
    ["a.png", null],
    ["", null],
    [undefined, null],
  ])("stores the photo %o as %o", async (image, imageUrl) => {
    expect(await recordFriend({ ...profile, image })).toEqual({
      email: "ana@example.com",
      name: "Ana",
      imageUrl,
      signedInAt: profile.signedInAt,
    });
  });

  it.each([
    [{ code: "P2021" }, '"code":"P2021"'],
    [{ code: "ana@example.com" }, "friend_record_failed"],
    [{}, "friend_record_failed"],
  ])("logs a failure without the error's text", async (extra, expected) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const message = "ana@example.com postgresql://u:secret@host/app";
    save.mockRejectedValueOnce(Object.assign(new Error(message), extra));

    await expect(recordFriend(profile)).rejects.toThrow(
      FriendRecordUnavailableError,
    );
    const lines = log.mock.calls.join();
    expect(lines).toContain(expected);
    expect(lines).not.toMatch(/@|secret|Ana/);
  });
});
