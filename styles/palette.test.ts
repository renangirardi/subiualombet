import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/testing/contrastRatio";
import { colors } from "./tokens";

describe("visual-theme palette", () => {
  it("criterion 1: the palette holds the values of the Feature Brief", () => {
    expect(colors).toEqual({
      background: "#14122b",
      surface: "#25214a",
      text: "#f3f0ff",
      textMuted: "#b4aedb",
      border: "#3d3768",
      borderStrong: "#8a82bd",
      primary: "#ff8a3d",
      onPrimary: "#14122b",
      moon: "#ffe08a",
      danger: "#a3243b",
      success: "#5fd38d",
      warning: "#ffd23f",
      googleFill: "#ffffff",
      googleStroke: "#747775",
      googleText: "#1f1f1f",
    });
  });

  it.each([
    ["text", "background", 16.3],
    ["text", "surface", 13.4],
    ["textMuted", "background", 8.7],
    ["textMuted", "surface", 7.2],
    ["onPrimary", "primary", 7.8],
    ["googleText", "googleFill", 16.5],
    ["primary", "background", 7.8],
    ["primary", "surface", 6.4],
    ["googleFill", "background", 18.2],
    ["googleFill", "surface", 15.1],
    ["borderStrong", "background", 5.2],
    ["borderStrong", "surface", 4.3],
    ["moon", "background", 14.1],
    ["moon", "surface", 11.7],
  ] as const)("criterion 1: %s on %s measures %s:1", (front, back, ratio) => {
    expect(contrastRatio(colors[front], colors[back])).toBeCloseTo(ratio, 1);
  });
});
