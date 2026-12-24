// The stylesheet checks docs/features/draft-order.md asks of components/draft/:
// measured pairs, color tokens and defined variables.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { cssRules, EDGE } from "@/testing/cssRules";

const rules = [...cssRules("components/draft/draft.module.css")];
const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
const declared = rules.flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);

describe("draft-order: colors, focus and sizes in the stylesheet", () => {
  // The pairs measured in styles/tokens.test.ts that this sheet may use.
  const TEXT = ["text/background", "text/surface", "on-primary/primary"];
  // Never holds text.
  const SHAPES = [".dialog::backdrop"];

  it("draws text only in measured pairs", () => {
    const used = rules.flatMap(([selector, declarations]) => {
      const fill = token(
        declarations.background ?? declarations["background-color"],
      );
      const ink = token(declarations.color);
      if (fill)
        return SHAPES.includes(selector) ? [] : [`${ink ?? "text"}/${fill}`];
      return ink ? [`${ink}/background`, `${ink}/surface`] : [];
    });
    expect(used).toContain("on-primary/primary");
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
      if (value.endsWith("transparent")) continue;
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

  it("rings every control and focus target, and removes no outline", () => {
    const outlines = declared.filter(({ property }) =>
      property.startsWith("outline"),
    );
    const rings = outlines.filter(({ property }) => property === "outline");
    expect(rings.map(({ selector }) => selector).sort()).toEqual([
      ".button:focus-visible",
      ".part h2:focus-visible",
      ".secondary:focus-visible",
      ".years input:focus-visible",
    ]);
    for (const { value } of rings) {
      expect(value).toBe("var(--sizing-focus-ring) solid var(--color-moon)");
    }
    expect(outlines.map(({ value }) => value)).not.toContain("none");
  });

  it.each([".button", ".secondary", ".years label"])(
    "gives %s a touch target that can grow with the text",
    (selector) => {
      const rule = Object.fromEntries(rules)[selector];
      expect(rule["min-height"]).toBe("var(--sizing-touch-target)");
      expect(rule).not.toHaveProperty("height");
    },
  );

  it("lets a long name shrink beside its picture", () => {
    expect(Object.fromEntries(rules)[".order span"]["min-width"]).toBe("0");
  });
});
