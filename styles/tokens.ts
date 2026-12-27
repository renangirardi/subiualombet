// The visual theme: a cartoon cemetery at night
// (docs/features/visual-theme.md). Every color pair in use has a contrast row in
// tokens.test.ts.
export const colors = {
  background: "#14122b",
  surface: "#25214a",
  text: "#f3f0ff",
  textMuted: "#b4aedb",
  // Decorative lines only: too faint to mark an edge.
  border: "#3d3768",
  borderStrong: "#8a82bd",
  primary: "#ff8a3d",
  onPrimary: "#14122b",
  moon: "#ffe08a",
  // A fill under `text`, never a text color.
  danger: "#a3243b",
  success: "#5fd38d",
  warning: "#ffd23f",
  // Google's own values for its sign-in button, and for nothing else.
  googleFill: "#ffffff",
  googleStroke: "#747775",
  googleText: "#1f1f1f",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
} as const;

const SYSTEM_FONTS =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// The two `--font-*` variables are set by `next/font` in app/layout.tsx.
export const typography = {
  fontFamily: SYSTEM_FONTS,
  headingFontFamily: `var(--font-grandstander), ${SYSTEM_FONTS}`,
  // Google's sign-in button only.
  googleFontFamily: `var(--font-google-sans), ${SYSTEM_FONTS}`,
  scale: {
    xs: { fontSize: 12, lineHeight: 16 },
    sm: { fontSize: 14, lineHeight: 20 },
    md: { fontSize: 16, lineHeight: 24 },
    lg: { fontSize: 18, lineHeight: 28 },
    xl: { fontSize: 20, lineHeight: 28 },
    "2xl": { fontSize: 24, lineHeight: 32 },
  },
} as const;

export const radius = {
  control: 6,
  surface: 8,
  sheet: 12,
  pill: 9999,
} as const;

export const sizing = {
  touchTarget: 48,
  column: 480,
  // The season lists side by side: the page with them, and each one at least.
  wide: 1120,
  list: 240,
  moon: 80,
  hill: 160,
  // The drawing on the hill; it shrinks with a narrower column.
  scene: 328,
  // Width and height of an icon beside a label.
  icon: 20,
  photo: 64,
  // The picture in the announcement of new picks.
  photoSmall: 32,
  photoBorder: 3,
  border: 1,
  focusRing: 3,
  focusGap: 3,
  googleLogo: 20,
  googlePadding: 12,
  googleGap: 10,
} as const;
