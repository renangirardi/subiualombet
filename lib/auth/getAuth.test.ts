import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Loads the library once, outside any time limit. After a reset it only runs
// again, which takes milliseconds.
import "./getAuth";

const SETTINGS = {
  BETTER_AUTH_SECRET: "test-only-secret-0123456789-abcdefghij",
  BETTER_AUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "fake-client-id",
  GOOGLE_CLIENT_SECRET: "fake-client-secret",
};

/** A fresh module, so no instance is left over from another test. */
async function load() {
  return (await import("./getAuth")).getAuth;
}

beforeEach(() => {
  vi.resetModules();
  for (const [name, value] of Object.entries(SETTINGS)) {
    vi.stubEnv(name, value);
  }
});

afterEach(() => vi.unstubAllEnvs());

describe("getAuth", () => {
  it("shares one instance between calls", async () => {
    const getAuth = await load();
    const first = getAuth();
    expect(first).not.toBeNull();
    expect(getAuth()).toBe(first);
  });

  it.each(Object.keys(SETTINGS))("returns null without %s", async (name) => {
    vi.stubEnv(name, "");
    const getAuth = await load();
    expect(getAuth()).toBeNull();
  });

  it("returns null once a setting is gone, despite the instance", async () => {
    const getAuth = await load();
    expect(getAuth()).not.toBeNull();
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect(getAuth()).toBeNull();
  });

  it("builds the instance once the settings appear", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    const getAuth = await load();
    expect(getAuth()).toBeNull();
    vi.stubEnv("GOOGLE_CLIENT_ID", "fake-client-id");
    expect(getAuth()).not.toBeNull();
  });
});
