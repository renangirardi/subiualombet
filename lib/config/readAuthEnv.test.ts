import { describe, expect, it } from "vitest";
import { readAuthEnv } from "./readAuthEnv";

const env = {
  BETTER_AUTH_SECRET: "test-only-secret-0123456789-abcdefghij",
  BETTER_AUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
};

describe("readAuthEnv", () => {
  it("returns complete variables", () => {
    expect(readAuthEnv(env)).toEqual(env);
  });

  it("returns null without Google credentials", () => {
    expect(readAuthEnv({ ...env, GOOGLE_CLIENT_ID: undefined })).toBeNull();
  });
});
