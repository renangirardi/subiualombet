import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isAllowedFriend } from "./isAllowedFriend";

const LIST =
  "ana@example.com,bia@example.com,caio@example.com,duda@example.com";

beforeEach(() => {
  vi.stubEnv("ALLOWED_EMAILS", LIST);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("isAllowedFriend", () => {
  it("accepts a listed, verified address", () => {
    const user = { email: "ana@example.com", emailVerified: true };
    expect(isAllowedFriend(user)).toBe(true);
  });

  it.each([
    "eva@example.com",
    "xana@example.com",
    "ana@example.com.br",
    "ana+bet@example.com",
    "",
  ])("refuses the unlisted address %j", (email) => {
    expect(isAllowedFriend({ email, emailVerified: true })).toBe(false);
  });

  it.each([false, undefined, "true", 1])(
    "refuses a listed address whose verified flag is %j",
    (flag) => {
      const emailVerified = flag as boolean;
      const user = { email: "ana@example.com", emailVerified };
      expect(isAllowedFriend(user)).toBe(false);
    },
  );

  it("refuses everyone while the list is invalid", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("ALLOWED_EMAILS", "ana@example.com");
    const user = { email: "ana@example.com", emailVerified: true };
    expect(isAllowedFriend(user)).toBe(false);
  });
});
