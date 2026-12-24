import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { typography } from "@/styles/tokens";
import RootLayout from "./layout";

type FontOptions = { variable: string; weight: string; subsets: string[] };

// The options each font was loaded with, when the layout module was imported.
const loaded = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/font/google", () => {
  const load = (name: string) => (options: { variable: string }) => {
    loaded.set(name, options);
    return { variable: `class${options.variable}` };
  };
  return {
    Grandstander: load("Grandstander"),
    Google_Sans: load("Google_Sans"),
  };
});
vi.mock("@vercel/analytics/next", () => ({ Analytics: () => null }));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: () => null }));

const optionsOf = (name: string) =>
  loaded.get(name) as FontOptions & { display?: string; preload?: boolean };

describe("RootLayout fonts", () => {
  const html = renderToStaticMarkup(<RootLayout>conteúdo</RootLayout>);

  it("criterion 2: serves Grandstander bold for headings, with Latin accents", () => {
    expect(optionsOf("Grandstander")).toMatchObject({
      weight: "700",
      subsets: ["latin", "latin-ext"],
    });
  });

  it("criterion 3: serves Google Sans Medium for the Google button", () => {
    expect(optionsOf("Google_Sans").weight).toBe("500");
  });

  it("criterion 3: does not preload Google Sans, used by one view only", () => {
    expect(optionsOf("Google_Sans").preload).toBe(false);
  });

  it.each([
    ["headings", "Grandstander", typography.headingFontFamily],
    ["the Google button", "Google_Sans", typography.googleFontFamily],
  ])("defines on <html> the font variable that %s read", (_, font, family) => {
    const { variable } = optionsOf(font);
    expect(family.startsWith(`var(${variable}), `)).toBe(true);
    expect(html).toMatch(new RegExp(`<html[^>]*class="[^"]*class${variable}`));
  });

  it.each(["Grandstander", "Google_Sans"])(
    "shows text in the system font while or if a font does not load",
    (font) => {
      // next/font's default is "swap"; "block" and "optional" would not do.
      expect(optionsOf(font).display ?? "swap").toBe("swap");
      expect(typography.headingFontFamily).toContain(typography.fontFamily);
      expect(typography.googleFontFamily).toContain(typography.fontFamily);
    },
  );
});
