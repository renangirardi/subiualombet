// jsdom applies no CSS Modules and no layout, so tests read what a stylesheet
// declares. Knows flat rules only, and refuses anything else.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type Declarations = Record<string, string>;

// Every property that can color an edge: not radius, width, style or offset.
export const EDGE =
  /^(border|outline)(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?$/;

/** Selector to declarations, with later rules winning, as in one stylesheet. */
export function cssRules(path: string): Map<string, Declarations> {
  const css = readFileSync(resolve(process.cwd(), path), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  if (css.includes("@")) throw new Error(`${path}: at-rules are not read`);
  const rules = new Map<string, Declarations>();
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations = Object.fromEntries(
      body
        .split(";")
        .filter((line) => line.includes(":"))
        .map((line) => {
          const at = line.indexOf(":");
          return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
        }),
    );
    for (const selector of selectors.split(",").map((each) => each.trim())) {
      rules.set(selector, { ...rules.get(selector), ...declarations });
    }
  }
  return rules;
}
