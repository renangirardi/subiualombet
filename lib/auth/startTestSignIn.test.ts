import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jar } from "@/testing/fakeNextRequest";
import { startTestSignIn } from "./startTestSignIn";
import { TEST_COOKIE } from "./testCookie";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));

beforeEach(() => {
  jar.clear();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv(
    "ALLOWED_EMAILS",
    "ana@example.com,bia@example.com,caio@example.com,real@example.org",
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("startTestSignIn", () => {
  it("sets the cookie of a made-up friend without Google", async () => {
    expect(await startTestSignIn("Ana")).toBe("/");
    expect([...jar.keys()]).toEqual([TEST_COOKIE]);
  });

  it.each([undefined, "Real", "real@example.org", "ana"])(
    "refuses %j without logging it",
    async (choice) => {
      const log = vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(await startTestSignIn(choice)).toBe("/?error=sign_in_failed");
      expect(jar.size).toBe(0);
      expect(log.mock.calls).toEqual([
        ['{"level":"warn","event":"test_sign_in_refused"}'],
      ]);
    },
  );
});
