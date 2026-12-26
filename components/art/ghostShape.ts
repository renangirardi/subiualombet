// The ghost that stands for a friend with no initials, as data: drawn as SVG
// by GhostFace and on the canvas of the scoreboard image.

export const GHOST = {
  /** Room for the hem inside a circle. */
  viewBox: "-2 -2 36 36",
  body: "M5 29V15C5 8 9.5 3 16 3S27 8 27 15V29L23.3 26L19.7 29L16 26L12.3 29L8.7 26Z",
  eyes: [
    { cx: 11.5, cy: 13.5, rx: 2.5, ry: 3.2 },
    { cx: 20.5, cy: 13.5, rx: 2.5, ry: 3.2 },
  ],
  mouth: "M11 19H21C20.5 22.5 18.5 24 16 24S11.5 22.5 11 19Z",
} as const;
