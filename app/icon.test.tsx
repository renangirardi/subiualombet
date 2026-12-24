// The browser-tab icon, `app/icon.svg`. `scripts/checkProject.mjs` does not read
// SVG files, so its colors are guarded here. That the built `/` links it is
// checked by `scripts/checkPublishedApp.mjs`.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colors } from "@/styles/tokens";

const source = readFileSync("app/icon.svg", "utf8");
const icon = new DOMParser().parseFromString(source, "image/svg+xml");
const elements = [...icon.querySelectorAll("*")];
const allowed: string[] = [colors.text, colors.background];
const SHAPES = "path, rect, circle, ellipse, polygon, polyline, line";

describe("welcome-illustration: the tab icon", () => {
  it("criterion 5: is a well-formed SVG with a view box", () => {
    expect(icon.querySelector("parsererror")).toBeNull();
    const root = icon.documentElement;
    expect(root.localName).toBe("svg");
    expect(root.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(root.getAttribute("viewBox")).toBe("0 0 32 32");
  });

  it("criterion 5: names only the text and background colors", () => {
    const named = elements.flatMap((element) =>
      [...element.attributes]
        .filter(({ name }) => /^(fill|stroke|color|.*-color)$/.test(name))
        .map(({ value }) => value),
    );
    const written = source.match(/#[0-9a-fA-F]{3,8}\b|(rgb|hsl)a?\(/g) ?? [];
    expect(named.length).toBeGreaterThan(0);
    expect([...named, ...written].filter((c) => !allowed.includes(c))).toEqual(
      [],
    );
    expect(icon.querySelectorAll("style, [style]")).toHaveLength(0);
  });

  it("criterion 5: leaves no shape in the browser's default black", () => {
    const shapes = [...icon.querySelectorAll(SHAPES)];
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) {
      const fill = shape.closest("[fill]")?.getAttribute("fill");
      expect(allowed, shape.outerHTML).toContain(fill);
    }
  });

  it("criterion 5: has no text, script or outside address", () => {
    expect(icon.documentElement.textContent!.trim()).toBe("");
    expect(
      icon.querySelectorAll(
        "text, title, desc, script, style, image, use, a, foreignObject",
      ),
    ).toHaveLength(0);
    for (const element of elements) {
      for (const { name } of element.attributes) {
        expect(name).not.toMatch(/^on|href$|^src$/);
      }
    }
    // The namespace is a name, never fetched.
    const rest = source.replace('xmlns="http://www.w3.org/2000/svg"', "");
    expect(rest).not.toMatch(/url\(|:\/\/|data:|<!DOCTYPE|<\?xml-stylesheet/i);
  });

  it("puts a light ghost with a dark face on a rounded night square", () => {
    const square = icon.querySelector("rect")!;
    expect(square.getAttribute("width")).toBe("32");
    expect(square.getAttribute("height")).toBe("32");
    expect(Number(square.getAttribute("rx"))).toBeGreaterThan(0);
    expect(square.getAttribute("fill")).toBe(colors.background);
    const [ghost, ...face] = [...icon.querySelectorAll(SHAPES)].slice(1);
    expect(ghost.getAttribute("fill")).toBe(colors.text);
    expect(face.map((shape) => shape.getAttribute("fill"))).toEqual(
      Array(3).fill(colors.background),
    );
  });
});
