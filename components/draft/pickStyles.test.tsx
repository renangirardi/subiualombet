// The stylesheet checks of draftStyles.test.tsx, for the picking's stylesheet,
// and what keeps a long name from scrolling the board sideways.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { cssRules, EDGE } from "@/testing/cssRules";

const rules = cssRules("components/draft/pick.module.css");
const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
const declared = [...rules].flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);

describe("draft-picks: colors, focus and sizes in the stylesheet", () => {
  // The pairs measured in styles/tokens.test.ts that this sheet may use.
  const TEXT = ["text/background", "text/surface"];

  it("draws text only in measured pairs", () => {
    const used = [...rules.values()].flatMap((declarations) => {
      const fill = token(
        declarations.background ?? declarations["background-color"],
      );
      const ink = token(declarations.color);
      if (fill) return [`${ink ?? "text"}/${fill}`];
      return ink ? [`${ink}/background`, `${ink}/surface`] : [];
    });
    expect(used).toContain("text/surface");
    expect(used.filter((pair) => !TEXT.includes(pair))).toEqual([]);
  });

  it("takes every color from a token, and edges from measured ones", () => {
    const colored = ["color", "background", "background-color", "accent-color"];
    for (const { selector, property, value } of declared) {
      if (colored.includes(property)) {
        expect(value, `${selector} ${property}`).toMatch(
          /^var\(--color-[a-z-]+\)$/,
        );
      }
      if (!EDGE.test(property) || value === "0") continue;
      expect(["border-strong", "moon"], `${selector} ${property}`).toContain(
        token(value),
      );
    }
  });

  it("reads no CSS variable that nothing defines", () => {
    const published = cssVariables();
    const read = declared.flatMap(({ value }) =>
      [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]),
    );
    expect(read.length).toBeGreaterThan(0);
    expect(read.filter((name) => !published.includes(`${name}:`))).toEqual([]);
  });

  it("rings the field and each focus target, and removes no outline", () => {
    const outlines = declared.filter(({ property }) =>
      property.startsWith("outline"),
    );
    const rings = outlines.filter(({ property }) => property === "outline");
    expect(rings.map(({ selector }) => selector).sort()).toEqual([
      ".heading:focus-visible",
      ".input:focus-visible",
      ".turn:focus-visible",
    ]);
    for (const { value } of rings) {
      expect(value).toBe("var(--sizing-focus-ring) solid var(--color-moon)");
    }
    expect(outlines.map(({ value }) => value)).not.toContain("none");
  });

  it("gives the field a touch target that can grow with the text", () => {
    const input = rules.get(".input")!;
    expect(input["min-height"]).toBe("var(--sizing-touch-target)");
    expect(input).not.toHaveProperty("height");
    expect(input.width).toBe("100%");
  });

  it.each([".said", ".name", ".chosen"])(
    "lets %s break a name with no space",
    (selector) => {
      expect(rules.get(selector)!["overflow-wrap"]).toBe("anywhere");
    },
  );

  it("lets a picked name shrink beside its picture", () => {
    expect(rules.get(".said")!["min-width"]).toBe("0");
  });
});
