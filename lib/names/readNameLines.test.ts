import { describe, expect, it } from "vitest";
import { readNameLines } from "./readNameLines";

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `Nome ${index}`).join("\n");

describe("readNameLines", () => {
  it.each(["\n", "\r\n", "\r"])("reads lines that end in %j", (end) => {
    const text = ["Ana  Teste", "", " \u200b ", "...", "Bia"].join(end);
    expect(readNameLines(text)).toEqual({
      problem: null,
      names: ["Ana Teste", "Bia"],
      invalid: ["..."],
    });
  });

  it("finds nothing in blank and invisible lines", () => {
    expect(readNameLines(" \n\u200b\n\t")).toEqual({ problem: "empty" });
  });

  it("takes 1,000 lines that are not blank, and refuses 1,001", () => {
    expect(readNameLines(`${lines(1000)}\n\n`).problem).toBeNull();
    expect(readNameLines(lines(1001)).problem).toBe("too_big");
  });

  it("counts a line ending as one character", () => {
    const text = `${"a".repeat(99_997)}\r\nbc`;
    expect(readNameLines(text).problem).toBeNull();
    expect(readNameLines(`${text}d`).problem).toBe("too_big");
  });
});
