import axe from "axe-core";
import { expect } from "vitest";

/** Runs axe on a rendered tree. jsdom cannot measure contrast, so it is off. */
export async function expectNoA11yViolations(node: Element): Promise<void> {
  const results = await axe.run(node, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}
