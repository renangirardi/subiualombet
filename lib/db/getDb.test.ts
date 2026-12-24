import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./getDb";

afterEach(() => vi.unstubAllEnvs());

describe("getDb", () => {
  it("fails without a connection string, then reuses one client", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(() => getDb()).toThrow("DATABASE_URL");

    // Creating the client opens no connection, so no database is needed.
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@db.example.com/app");
    expect(getDb()).toBe(getDb());
  });
});
