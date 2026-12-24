// The illustration of `/`: its markup and what its stylesheet declares. jsdom
// draws nothing, so the look is checked by hand (docs/accessibility.md).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { sizing } from "@/styles/tokens";
import { cssRules, type Declarations } from "@/testing/cssRules";
import { CemeteryScene } from "./CemeteryScene";
import styles from "./CemeteryScene.module.css";

const sheet = cssRules("components/art/CemeteryScene.module.css");
const declarations = [...sheet].flatMap(([selector, rule]) =>
  Object.entries(rule).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);
const paint = (role: string) => `var(--color-${role})`;

function draw(): SVGSVGElement {
  return render(<CemeteryScene />).container.querySelector("svg")!;
}
const elements = (svg: Element) => [svg, ...svg.querySelectorAll("*")];
const part = (svg: Element, name: string) => [
  ...svg.getElementsByClassName(styles[name]),
];
const rule = (name: string): Declarations => sheet.get(`.${name}`) ?? {};

describe("welcome-illustration: the drawing", () => {
  it("criterion 1: draws one smiling ghost face and three tombstones", () => {
    const face = part(draw(), "face").map((shape) => shape.tagName);
    // Two eyes and one mouth: a single face, so a single ghost.
    expect(face.sort()).toEqual(["ellipse", "ellipse", "path"]);
    // The body and its two hands.
    expect(part(document.body, "ghost")).toHaveLength(3);
    expect(part(document.body, "stone")).toHaveLength(3);
  });

  it("criterion 2: is hidden from assistive technology and takes no focus", () => {
    const svg = draw();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    for (const element of elements(svg)) {
      expect(element.hasAttribute("tabindex"), element.tagName).toBe(false);
      expect(element.tagName).not.toBe("a");
    }
  });

  it("criterion 2: holds no text, title or description", () => {
    const svg = draw();
    expect(svg.textContent).toBe("");
    expect(svg.querySelectorAll("title, desc, text")).toHaveLength(0);
    for (const name of ["aria-label", "aria-labelledby", "role"]) {
      expect(svg.hasAttribute(name), name).toBe(false);
    }
  });

  it("criterion 2: is drawn inline and loads no file", () => {
    const svg = draw();
    expect(document.querySelector("img")).toBeNull();
    expect(
      svg.querySelectorAll("image, use, foreignObject, style, script"),
    ).toHaveLength(0);
    expect(svg.outerHTML).not.toMatch(/href=|url\(|\ssrc=/);
    expect(declarations.filter(({ value }) => value.includes("url("))).toEqual(
      [],
    );
  });

  it("criterion 3: paints only with the Brief's roles, or nothing", () => {
    const allowed = [
      "none",
      "transparent",
      ...["text", "background", "border-strong", "border", "text-muted"].map(
        paint,
      ),
    ];
    const painted = declarations.filter(({ property }) =>
      /^(fill|stroke)$/.test(property),
    );
    expect(painted.length).toBeGreaterThan(0);
    for (const { selector, property, value } of painted) {
      expect(allowed, `${selector} ${property}`).toContain(value);
    }
    const otherPaint = declarations.filter(({ property }) =>
      /color|background|filter|^--/.test(property),
    );
    expect(otherPaint).toEqual([]);
  });

  it("criterion 3: no shape brings its own paint past the stylesheet", () => {
    for (const element of elements(draw())) {
      for (const name of ["fill", "stroke", "style", "color", "stop-color"]) {
        expect(element.hasAttribute(name), `${element.tagName} ${name}`).toBe(
          false,
        );
      }
    }
  });

  it("criterion 3: a shape without a class paints nothing, never black", () => {
    const svg = draw();
    expect(svg.classList.contains(styles.scene)).toBe(true);
    expect(rule("scene")).toMatchObject({ fill: "none", stroke: "none" });
  });

  it("criterion 3: ghost, face and tombstones take their own roles", () => {
    expect(rule("ghost").fill).toBe(paint("text"));
    expect(rule("face").fill).toBe(paint("background"));
    expect(rule("stone").fill).toBe(paint("border-strong"));
  });

  it("does not move", () => {
    const svg = draw();
    expect(
      svg.querySelectorAll("animate, animateTransform, animateMotion, set"),
    ).toHaveLength(0);
    const moving = declarations.filter(({ property }) =>
      /^(animation|transition)/.test(property),
    );
    expect(moving).toEqual([]);
  });

  it("uses no ids, so a second copy cannot clash with the first", () => {
    expect(draw().querySelectorAll("[id]")).toHaveLength(0);
  });

  it("shrinks in proportion with a column narrower than the drawing", () => {
    expect(draw().getAttribute("viewBox")).toMatch(/^0 0 \d+ \d+$/);
    expect(rule("scene")).toMatchObject({
      width: "var(--sizing-scene)",
      "max-width": "100%",
      height: "auto",
    });
    expect(sizing.scene).toBeGreaterThan(0);
    expect(sizing.scene).toBeLessThanOrEqual(sizing.column);
  });

  it("its own rule sizes it and resets paint, nothing else", () => {
    // Whole, so nothing here can move it over content, hide it or squash it.
    expect(rule("scene")).toEqual({
      "flex-shrink": "0",
      width: "var(--sizing-scene)",
      "max-width": "100%",
      height: "auto",
      fill: "none",
      stroke: "none",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
  });

  it("reads no CSS variable that nothing defines", () => {
    const published = cssVariables();
    const read = declarations.flatMap(({ value }) =>
      [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]),
    );
    expect(read.length).toBeGreaterThan(0);
    expect(read.filter((name) => !published.includes(`${name}:`))).toEqual([]);
  });
});
