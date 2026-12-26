import { describe, expect, it } from "vitest";
import { sortNames } from "./sortNames";

describe("sortNames", () => {
  it("sorts in Portuguese", () => {
    expect(sortNames(["Erika", "Érico", "Eric"])).toEqual([
      "Eric",
      "Érico",
      "Erika",
    ]);
  });

  it("orders names that tie by their code points", () => {
    // The same letter, composed and not: the collator sees no difference.
    const composed = "\u00e9";
    const decomposed = "e\u0301";
    expect(sortNames([composed, decomposed])).toEqual([decomposed, composed]);
    expect(sortNames(["a\u{1d400}", "a\uff21", "a"])[0]).toBe("a");
  });
});
