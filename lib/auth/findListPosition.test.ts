// Criterion 3 of docs/features/friend-avatar.md: a friend's place in the list.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findListPosition } from "./findListPosition";

const LIST =
  "ana@example.com,bia@example.com,caio@example.com,duda@example.com";

beforeEach(() => vi.stubEnv("ALLOWED_EMAILS", LIST));
afterEach(() => vi.unstubAllEnvs());

describe("friend-avatar criterion 3: the list position", () => {
  it.each([
    ["ana@example.com", 0],
    ["bia@example.com", 1],
    ["caio@example.com", 2],
    ["duda@example.com", 3],
  ])("of %s is %i", (email, position) => {
    expect(findListPosition(email)).toBe(position);
  });

  it("ignores capitals and spaces, in the list and in the address", () => {
    vi.stubEnv(
      "ALLOWED_EMAILS",
      " Ana@Example.com , BIA@example.com,  caio@EXAMPLE.COM ,duda@example.com ",
    );
    expect(findListPosition("ana@example.com")).toBe(0);
    expect(findListPosition("bia@example.com")).toBe(1);
    expect(findListPosition("  Caio@Example.com ")).toBe(2);
  });

  it("follows the list when it is reordered", () => {
    expect(findListPosition("ana@example.com")).toBe(0);
    vi.stubEnv(
      "ALLOWED_EMAILS",
      "duda@example.com,caio@example.com,bia@example.com,ana@example.com",
    );
    expect(findListPosition("ana@example.com")).toBe(3);
  });

  it("throws for an address not on the list, without quoting it", () => {
    let message = "";
    try {
      findListPosition("eva@example.com");
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe("Address without a list position");
  });

  it("throws when the list is invalid", () => {
    vi.stubEnv("ALLOWED_EMAILS", "ana@example.com");
    expect(() => findListPosition("ana@example.com")).toThrow(
      "Address without a list position",
    );
  });
});
