import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/testing/contrastRatio";
import { cssVariables } from "./cssVariables";
import { colors } from "./tokens";

// One row per color pair the app relies on. Add the row with the first use.
const textPairs = [
  ["text", "background"],
  ["textMuted", "background"],
] as const;

describe("tokens", () => {
  it.each(textPairs)("%s on %s reads at 4.5:1", (front, back) => {
    expect(contrastRatio(colors[front], colors[back])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("are published as CSS variables", () => {
    const css = cssVariables();
    expect(css).toContain(`--color-text-muted: ${colors.textMuted};`);
    expect(css).toContain("--spacing-md: 16px;");
    expect(css).toContain("--sizing-touch-target: 48px;");
    expect(css).toContain("--line-height-2xl: 32px;");
  });
});
