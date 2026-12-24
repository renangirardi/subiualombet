import { describe, expect, it } from "vitest";
import { assertLocalDatabase } from "./assertLocalDatabase";

describe("assertLocalDatabase", () => {
  it.each(["localhost:5432", "127.0.0.1:6000", "[::1]:5432"])(
    "accepts %s",
    (host) => {
      expect(() =>
        assertLocalDatabase(`postgresql://u:p@${host}/app`),
      ).not.toThrow();
    },
  );

  it.each([
    "postgresql://u:secret@ep-x.neon.tech/app",
    "postgresql://u:secret@localhost.example.com/app",
    "postgresql://u:secret@localhost/app?host=ep-x.neon.tech",
    "https://localhost/app",
    "not an address",
  ])("refuses %s without echoing the password", (url) => {
    expect(() => assertLocalDatabase(url)).toThrow("not a local Postgres");
    expect(() => assertLocalDatabase(url)).not.toThrow("secret");
  });
});
