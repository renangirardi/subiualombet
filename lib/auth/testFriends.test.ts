import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readTestSignInOffer } from "./testFriends";

const LIST = "Ana@Example.com ,bia@example.com.br,caio@sub.example.com,d@x.org";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("ALLOWED_EMAILS", LIST);
});

afterEach(() => vi.unstubAllEnvs());

describe("readTestSignInOffer", () => {
  it("offers only addresses of exactly example.com", () => {
    expect(readTestSignInOffer()).toEqual({
      friends: [{ email: "ana@example.com", name: "Ana" }],
      problem: null,
    });
  });

  it("says when the list is invalid", () => {
    vi.stubEnv("ALLOWED_EMAILS", "");
    expect(readTestSignInOffer()?.problem).toBe("invalid_list");
  });

  it("says when no address is made up", () => {
    vi.stubEnv("ALLOWED_EMAILS", "a@x.org,b@x.org,c@x.org,d@x.org");
    expect(readTestSignInOffer()?.problem).toBe("none_made_up");
  });

  it.each(["production", "test", "", "Development"])(
    "offers nothing with NODE_ENV %j",
    (value) => {
      vi.stubEnv("NODE_ENV", value);
      expect(readTestSignInOffer()).toBeNull();
    },
  );
});
