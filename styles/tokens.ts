// The UX/Frontend Guild's default values. The visual identity is a backlog
// feature and replaces values here, keeping the five exports.
export const colors = {
  background: "#18181b",
  surface: "#27272a",
  text: "#f4f4f5",
  textMuted: "#a1a1aa",
  border: "#3f3f46",
  borderStrong: "#71717a",
  primary: "#2563eb",
  danger: "#991b1b",
  success: "#16a34a",
  warning: "#ca8a04",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
} as const;

export const typography = {
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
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
} as const;
