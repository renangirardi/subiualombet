// Criterion 4 of docs/features/season-lists.md, as far as a stylesheet tells
// it (jsdom lays nothing out; the widths were checked by hand,
// docs/accessibility.md), and the checks of captainStyles.test.tsx for the
// lists' stylesheet.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { sizing, spacing } from "@/styles/tokens";
import { cssRules, EDGE } from "@/testing/cssRules";

const rules = cssRules("components/lists/lists.module.css");
const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
const declared = [...rules].flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);
/** How many lists of the least width, and their gaps, fit in this room. */
const fit = (room: number) =>
  Math.floor((room + spacing.md) / (sizing.list + spacing.md));

describe("season-lists criterion 4: side by side", () => {
  it("takes as many equal columns as fit, of at least 240 px or the whole room", () => {
    const grid = rules.get(".lists")!;
    expect(grid.display).toBe("grid");
    expect(grid["grid-template-columns"].replace(/\s+/g, " ")).toBe(
      "repeat( auto-fill, minmax(min(100%, var(--sizing-list)), 1fr) )",
    );
    expect(grid.gap).toBe("var(--spacing-md)");
    expect(cssVariables()).toContain("--sizing-list: 240px;");
  });

  // The page's padding is at least `spacing.md` on each side.
  it.each([
    [360, 1],
    [640, 2],
    [1280, 4],
  ])("has widths that give, on a %i px screen, %i columns", (screen, count) => {
    const room = Math.min(sizing.wide, screen - 2 * spacing.md);
    expect(fit(room)).toBe(count);
  });

  it("has no room for a fifth column at any width", () => {
    expect(sizing.wide).toBe(1120);
    expect(fit(sizing.wide)).toBe(4);
  });

  it("widens the page to 1120 px, and keeps the choice at the column's", () => {
    const view = cssRules("components/draft/captain.module.css");
    expect(view.get(".section")!["max-width"]).toBe("var(--sizing-column)");
    const page = cssRules("components/auth/authViews.module.css");
    expect(page.get(".wide")!["padding-inline"]).toBe(
      "max(var(--spacing-md), (100% - var(--sizing-wide)) / 2)",
    );
    expect(cssVariables()).toContain("--sizing-wide: 1120px;");
    expect(cssVariables()).toContain("--sizing-column: 480px;");
  });

  it.each([".name", ".card"])("lets %s shrink", (selector) => {
    expect(rules.get(selector)!["min-width"]).toBe("0");
  });

  it("breaks a name with no space, and lets the mark go below it", () => {
    expect(rules.get(".name")!["overflow-wrap"]).toBe("anywhere");
    expect(rules.get(".names li")!["flex-wrap"]).toBe("wrap");
  });
});

describe("season-lists: colors in the lists' stylesheet", () => {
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
