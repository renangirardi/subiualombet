import { describe, expect, it, vi } from "vitest";
import { logAuthLibrary } from "./logAuthLibrary";

describe("logAuthLibrary", () => {
  it("writes the message with addresses removed", () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    logAuthLibrary("debug", "Sign-up for ana@example.com");
    expect(log.mock.calls[0][0]).toContain("Sign-up for [email]");
    log.mockRestore();
  });
});
