import { describe, expect, it } from "vitest";
import { errorCode } from "./errorCode";

describe("draft-order: what of a failure is logged", () => {
  it.each(["P2002", "ECONNREFUSED", "57P01"])("keeps the code %s", (code) => {
    expect(errorCode(Object.assign(new Error("secret"), { code }))).toEqual({
      code,
    });
  });

  it.each([
    ["an address in the code", { code: "ana@example.com" }],
    ["a sentence in the code", { code: "could not connect" }],
    ["a code that is too long", { code: "A".repeat(33) }],
    ["a code that is a number", { code: 500 }],
    ["only a message", new Error("ana@example.com")],
    ["a string", "P2002"],
    ["null", null],
    ["undefined", undefined],
  ])("gives nothing for %s", (_, error) => {
    expect(errorCode(error)).toEqual({});
  });
});
