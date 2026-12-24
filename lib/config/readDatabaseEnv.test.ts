import { describe, expect, it } from "vitest";
import { readDatabaseEnv } from "./readDatabaseEnv";

describe("readDatabaseEnv", () => {
  it("accepts a postgres connection string", () => {
    const url = "postgresql://user:pass@db.example.com/app";
    expect(readDatabaseEnv({ DATABASE_URL: url })).toEqual({
      DATABASE_URL: url,
    });
  });

  it("refuses a missing variable", () => {
    expect(() => readDatabaseEnv({})).toThrow("DATABASE_URL");
  });

  it("refuses another protocol without echoing the value", () => {
    const read = () =>
      readDatabaseEnv({ DATABASE_URL: "https://user:secret@example.com" });
    expect(read).toThrow("DATABASE_URL");
    expect(read).not.toThrow("secret");
  });
});
