// Criterion 6 of docs/features/scoreboard.md, as far as a stylesheet tells it
// (jsdom lays nothing out; the widths were checked by hand,
// docs/accessibility.md): the checks of listsStyles.test.tsx for the
// scoreboard's stylesheet.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { cssRules, EDGE } from "@/testing/cssRules";

const rules = cssRules("components/lists/scoreboard.module.css");
const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
const declared = [...rules].flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);

describe("scoreboard criterion 6: nothing overlaps or scrolls sideways", () => {
  it.each([".name", ".said", ".card", ".first"])("lets %s shrink", (each) => {
    expect(rules.get(each)!["min-width"]).toBe("0");
  });

  it.each([".name", ".verdict"])(
    "breaks a name with no space in %s",
    (each) => {
      expect(rules.get(each)!["overflow-wrap"]).toBe("anywhere");
    },
  );

  it("lets the points go below a long name", () => {
    expect(rules.get(".said")!["flex-wrap"]).toBe("wrap");
  });

  it("keeps the column's width on the wide page", () => {
    expect(rules.get(".section")!["max-width"]).toBe("var(--sizing-column)");
  });
});

describe("scoreboard: colors in its stylesheet", () => {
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
    const colored = ["color", "background", "background-color"];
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

  it("removes no outline", () => {
    const outlines = declared.filter(({ property }) =>
      property.startsWith("outline"),
    );
    expect(outlines).toEqual([]);
  });
});
