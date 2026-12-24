import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jar } from "@/testing/fakeNextRequest";
import { encodeTestCookie, TEST_COOKIE } from "./testCookie";
import {
  clearTestCookie,
  readTestIdentity,
  writeTestCookie,
} from "./testSession";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));

const EMAIL = "ana@example.com";

function setCookie(value: string) {
  jar.set(TEST_COOKIE, encodeURIComponent(value));
}

beforeEach(() => {
  jar.clear();
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => vi.unstubAllEnvs());

describe("test sign-in cookie", () => {
  it("is read back as a verified identity, then cleared", async () => {
    await writeTestCookie(EMAIL);
    expect(await readTestIdentity()).toEqual({
      email: EMAIL,
      emailVerified: true,
      name: "Ana",
      image: null,
      signedInAt: expect.any(Date),
    });
    await clearTestCookie();
    expect(jar.size).toBe(0);
  });

  it.each([
    ["not JSON", "ana@example.com"],
    ["incomplete", JSON.stringify({ email: EMAIL })],
    ["not an address", encodeTestCookie("@example.com", new Date(0))],
    ["a real address", encodeTestCookie("a@x.org", new Date(0))],
    ["a future time", encodeTestCookie(EMAIL, new Date(Date.now() + 60_000))],
  ])("is ignored when it holds %s", async (_, value) => {
    setCookie(value);
    expect(await readTestIdentity()).toBeNull();
  });

  it("is neither read nor written outside development", async () => {
    setCookie(encodeTestCookie(EMAIL, new Date(0)));
    vi.stubEnv("NODE_ENV", "production");
    expect(await readTestIdentity()).toBeNull();
    await clearTestCookie();
    expect(jar.size).toBe(1);
    jar.clear();
    await writeTestCookie(EMAIL);
    expect(jar.size).toBe(0);
  });
});
