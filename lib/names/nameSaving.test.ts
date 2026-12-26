import { describe, expect, it } from "vitest";
import { namesToSave, repeatedNames } from "./nameSaving";

const NAMES = ["Zeca", "zeca", "Ana", "ZÉCA"];

describe("name saving", () => {
  it("keeps the first spelling of each name, sorted by the normalized one", () => {
    expect(namesToSave(NAMES)).toEqual([
      { name: "Ana", normalizedName: "ana" },
      { name: "Zeca", normalizedName: "zeca" },
    ]);
  });

  it("counts as repeated all but the first of each name saved", () => {
    expect(repeatedNames(NAMES, ["ana", "zeca"])).toEqual(["zeca", "ZÉCA"]);
    expect(repeatedNames(NAMES, ["ana"])).toEqual(["Zeca", "zeca", "ZÉCA"]);
  });
});
