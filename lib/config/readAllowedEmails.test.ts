import { describe, expect, it } from "vitest";
import { readAllowedEmails } from "./readAllowedEmails";

const four = "a@example.com,b@example.com,c@example.com,d@example.com";

describe("readAllowedEmails", () => {
  it("normalizes case and spaces", () => {
    const list = " A@Example.com ,b@example.com,c@example.com,d@example.com";
    expect(readAllowedEmails({ ALLOWED_EMAILS: list })).toEqual(
      four.split(","),
    );
  });

  it.each([
    undefined,
    "",
    "a@example.com,b@example.com,c@example.com",
    `${four},e@example.com`,
    `${four},`,
    "a@example.com,A@example.com,c@example.com,d@example.com",
    "a@example.com,b,c@example.com,d@example.com",
  ])("allows nobody for %o", (list) => {
    expect(readAllowedEmails({ ALLOWED_EMAILS: list })).toBeNull();
  });
});
