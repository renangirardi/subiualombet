import { colors, radius, sizing, spacing, typography } from "./tokens";

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function pixels(prefix: string, values: Record<string, number>): string[] {
  return Object.entries(values).map(
    ([name, value]) => `--${prefix}-${kebab(name)}: ${value}px;`,
  );
}

/** The `:root` rule that the CSS Modules read with `var()`. */
export function cssVariables(): string {
  const declarations = [
    ...Object.entries(colors).map(
      ([name, value]) => `--color-${kebab(name)}: ${value};`,
    ),
    ...pixels("spacing", spacing),
    ...pixels("radius", radius),
    ...pixels("sizing", sizing),
    `--font-family: ${typography.fontFamily};`,
    `--font-family-heading: ${typography.headingFontFamily};`,
    `--font-family-google: ${typography.googleFontFamily};`,
    ...Object.entries(typography.scale).flatMap(([name, step]) => [
      `--font-size-${name}: ${step.fontSize}px;`,
      `--line-height-${name}: ${step.lineHeight}px;`,
    ]),
  ];
  return `:root { ${declarations.join(" ")} }`;
}
