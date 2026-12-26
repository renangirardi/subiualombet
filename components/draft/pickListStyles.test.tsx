// The stylesheet checks of pickStyles.test.tsx, for the two sheets of the list
// of names (docs/features/pick-from-list.md). jsdom has no layout: what is seen
// at 360 px and 1280 px is checked by hand.
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { cssRules, EDGE } from "@/testing/cssRules";

const dialog = cssRules("components/draft/pickList.module.css");
const names = cssRules("components/draft/pickNames.module.css");
const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
const declared = [...dialog, ...names].flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);
/** Set by useVisibleViewport on the dialog, and read with a fallback. */
const SET_BY_SCRIPT = ["--view-height", "--view-top"];

describe("pick-from-list: colors, focus and sizes in the stylesheets", () => {
  // The pairs measured in styles/tokens.test.ts that these sheets may use.
  const TEXT = ["text/background", "text/surface"];

  it("draws text only in measured pairs", () => {
    const used = [...dialog, ...names].flatMap(([, declarations]) => {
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

  it("reads no CSS variable that nothing defines, but the window's, with a fallback", () => {
    const published = cssVariables();
    const read = declared.flatMap(({ value }) =>
      [...value.matchAll(/var\((--[\w-]+)(,)?/g)].map((match) => ({
        name: match[1],
        fallback: match[2] === ",",
      })),
    );
    const unpublished = read.filter(
      ({ name }) => !published.includes(`${name}:`),
    );
    expect(unpublished.map(({ name }) => name).sort()).toEqual(SET_BY_SCRIPT);
    expect(unpublished.every(({ fallback }) => fallback)).toBe(true);
  });

  it("rings the names, inside, and removes no outline", () => {
    const outlines = declared.filter(({ property }) =>
      property.startsWith("outline"),
    );
    expect(
      outlines.filter(({ property }) => property === "outline"),
    ).toStrictEqual([
      {
        selector: ".name:focus-visible",
        property: "outline",
        value: "var(--sizing-focus-ring) solid var(--color-moon)",
      },
    ]);
    expect(names.get(".name:focus-visible")!["outline-offset"]).toBe(
      "calc(-1 * var(--sizing-focus-ring))",
    );
    expect(outlines.map(({ value }) => value)).not.toContain("none");
  });

  it("gives a name a touch target that can grow with the text", () => {
    const name = names.get(".name")!;
    expect(name["min-height"]).toBe("var(--sizing-touch-target)");
    expect(name).not.toHaveProperty("height");
    expect(name.width).toBe("100%");
  });

  it("lets a name with no space break, in the list and in the button", () => {
    expect(names.get(".name")!["overflow-wrap"]).toBe("anywhere");
    expect(dialog.get(".register")!["overflow-wrap"]).toBe("anywhere");
    expect(dialog.get(".register")!["max-width"]).toBe("100%");
    expect(dialog.get(".register span")!["min-width"]).toBe("0");
  });

  it("scrolls the names and keeps the rest in view", () => {
    expect(names.get(".scroll")!["overflow-y"]).toBe("auto");
    expect(names.get(".scroll")!.flex).toBe("1 1 auto");
    for (const part of [".title", ".back", ".search", ".status", ".offer"]) {
      expect(dialog.get(part)!["flex-shrink"], part).toBe("0");
    }
  });
});
