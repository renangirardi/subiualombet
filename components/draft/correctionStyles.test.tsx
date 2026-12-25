// The stylesheet checks of draftStyles.test.tsx, for the correction's
// stylesheet, and what keeps its button from changing the board's widths.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { cssRules } from "@/testing/cssRules";

const rules = cssRules("components/draft/correction.module.css");
const declared = [...rules].flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);

describe("pick-correction: the stylesheet", () => {
  // Colors, edges and focus rings come from the rules it is added to.
  it("sets no color, edge or outline of its own", () => {
    const own = declared.filter(({ property }) =>
      /color|background|border|outline|opacity/.test(property),
    );
    expect(own).toEqual([]);
  });

  it("reads no CSS variable that nothing defines", () => {
    const published = cssVariables();
    const read = declared.flatMap(({ value }) =>
      [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]),
    );
    expect(read.length).toBeGreaterThan(0);
    expect(read.filter((name) => !published.includes(`${name}:`))).toEqual([]);
  });

  it("keeps the button as wide as its own text, below the name", () => {
    expect(rules.get(".correct")!["align-self"]).toBe("flex-start");
    const sized = declared.filter(({ property }) =>
      /width|height|position|float/.test(property),
    );
    expect(sized).toEqual([]);
  });

  it("puts the late message on a line of its own", () => {
    expect(rules.get(".late")!.display).toBe("block");
  });
});
