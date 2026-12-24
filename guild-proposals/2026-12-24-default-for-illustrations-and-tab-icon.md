## Proposal: Default format for illustrations and the browser-tab icon

**Guild**: UX/Frontend
**Context**: The Guild covers icons inside the interface and alt text, but not the format of an
illustration or the browser-tab icon. Herald had to choose both for `welcome-illustration`. The
style scan also skips `.svg` files, so colors repeated in an icon file can drift from the tokens.
**Proposed rule**: A decorative illustration drawn for the project is an inline SVG that takes its
colors from the design tokens and is hidden from assistive technology. Every web app ships a
browser-tab icon that reads on light and dark tab bars. A test checks that each color in an SVG
file drawn for the project equals a token value.
**Evidence**: subiualombet, `/quest-forge welcome-illustration`, 2026-12-24
**Generalization test**: Every web app has a browser tab, and any with drawings and design tokens
meets the same choice of format and the same risk of drift.
**Status**: open
