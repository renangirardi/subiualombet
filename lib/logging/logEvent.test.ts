import { afterEach, describe, expect, it, vi } from "vitest";
import { logEvent } from "./logEvent";

afterEach(() => vi.restoreAllMocks());

describe("logEvent", () => {
  it("writes one JSON line at the given level", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent("error", "health_failed", { reason: "timeout" });
    expect(JSON.parse(spy.mock.calls[0][0])).toEqual({
      level: "error",
      event: "health_failed",
      reason: "timeout",
    });
  });

  it("does not let a field overwrite the level or the event", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logEvent("info", "real", { event: "fake", level: "fake" });
    expect(JSON.parse(spy.mock.calls[0][0])).toEqual({
      level: "info",
      event: "real",
    });
  });
});
