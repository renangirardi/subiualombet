// The wrapper of the icon set (docs/features/icon-set.md). Who may import the
// package and which names exist are checked in iconEntryPoint.test.tsx.
import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { findStyleLiterals } from "@/scripts/rules.mjs";
import { sizing } from "@/styles/tokens";
import { cssRules } from "@/testing/cssRules";
import { Icon } from "./Icon";
import styles from "./Icon.module.css";

const sheet = cssRules("components/art/Icon.module.css");
const draw = () =>
  render(<Icon name="signOut" />).container.querySelector("svg")!;

describe("icon-set: the Icon wrapper", () => {
  it("criterion 2: draws an icon hidden from assistive technology, with no focus, text or title", () => {
    const icon = draw();
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.getAttribute("focusable")).toBe("false");
    expect(icon.querySelectorAll("title, desc, text, a")).toHaveLength(0);
    expect(icon.textContent).toBe("");
    for (const each of [icon, ...icon.querySelectorAll("*")]) {
      for (const name of ["tabindex", "role", "aria-label", "title"]) {
        expect(each.hasAttribute(name), `${each.tagName} ${name}`).toBe(false);
      }
    }
  });

  it("criterion 5: is 20 x 20 px, from sizing", () => {
    const icon = draw();
    expect(sizing.icon).toBe(20);
    expect(icon.getAttribute("width")).toBe(String(sizing.icon));
    expect(icon.getAttribute("height")).toBe(String(sizing.icon));
  });

  it("criterion 5: draws its lines in the color of the text around it", () => {
    const icon = draw();
    expect(icon.getAttribute("stroke")).toBe("currentColor");
    expect(icon.getAttribute("fill")).toBe("none");
    for (const shape of icon.querySelectorAll("*")) {
      expect(shape.hasAttribute("stroke"), shape.tagName).toBe(false);
      expect(shape.hasAttribute("fill"), shape.tagName).toBe(false);
    }
  });

  it("never shrinks, and its stylesheet sets no color, size or literal", () => {
    expect(draw().classList.contains(styles.icon)).toBe(true);
    // High-contrast modes therefore give it the color of the text.
    expect(Object.fromEntries(sheet)).toEqual({
      ".icon": { "flex-shrink": "0" },
    });
    const css = readFileSync("components/art/Icon.module.css", "utf8");
    expect(findStyleLiterals(css)).toEqual([]);
  });

  it("draws an arrow leaving a frame for signOut", () => {
    // The set's own class names the drawing.
    expect(draw().classList.contains("lucide-log-out")).toBe(true);
  });

  it("can be on one page twice, having no ids", () => {
    const { container } = render(
      <>
        <Icon name="signOut" />
        <Icon name="signOut" />
      </>,
    );
    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(container.querySelectorAll("[id]")).toHaveLength(0);
  });

  it("is drawn by the server, so it needs no browser code to show", () => {
    expect(renderToStaticMarkup(<Icon name="signOut" />)).toMatch(
      /^<svg [^>]*aria-hidden="true"[^>]*><(path|line|polyline|rect) .*<\/svg>$/,
    );
  });
});
