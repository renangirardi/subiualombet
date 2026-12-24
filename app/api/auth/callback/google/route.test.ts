// Deny by default: a public auth URL exists only where a route file does, so an
// endpoint that a library upgrade adds stays unreachable.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
// Static, so the sign-in library loads outside the time limit of the test.
import * as route from "./route";

const AUTH_ROUTES = "app/api/auth";

describe("the public auth API", () => {
  it("is Google's callback and nothing else", () => {
    const routes = readdirSync(AUTH_ROUTES, {
      recursive: true,
      encoding: "utf8",
    })
      .map((path) => path.replaceAll("\\", "/"))
      .filter((path) => /(^|\/)route\.[jt]sx?$/.test(path));
    expect(routes).toEqual(["callback/google/route.ts"]);
    expect(Object.keys(route)).toEqual(["GET"]);
  });
});
