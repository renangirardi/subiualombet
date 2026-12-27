import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/testing/contrastRatio";
import { cssVariables } from "./cssVariables";
import { colors } from "./tokens";

// One row per color pair the app relies on. Add the row with the first use.
const textPairs = [
  ["text", "background"],
  ["textMuted", "background"],
  ["text", "surface"],
  ["textMuted", "surface"],
  ["moon", "surface"],
  ["onPrimary", "primary"],
  ["onPrimary", "success"],
  ["onPrimary", "textMuted"],
  ["onPrimary", "moon"],
  ["googleText", "googleFill"],
] as const;

// Edges, the focus ring and the photo's border are not text: 3:1 is enough.
const edgePairs = [
  ["primary", "background"],
  ["primary", "surface"],
  ["googleFill", "background"],
  ["googleFill", "surface"],
  ["borderStrong", "background"],
  ["borderStrong", "surface"],
  ["moon", "background"],
  ["moon", "surface"],
] as const;

describe("tokens", () => {
  it.each(textPairs)("%s on %s reads at 4.5:1", (front, back) => {
    expect(contrastRatio(colors[front], colors[back])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it.each(edgePairs)("%s on %s marks an edge at 3:1", (front, back) => {
    expect(contrastRatio(colors[front], colors[back])).toBeGreaterThanOrEqual(
      3,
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
