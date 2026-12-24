## Proposal: The type scale follows the browser's font size setting

**Guild**: UX/Frontend
**Context**: The default tokens give font sizes and line heights in pixels, so a reader who raises
the browser's default font size sees no change; only page zoom enlarges the text.
**Proposed rule**: Publish font sizes and line heights in `rem`.
**Evidence**: subiualombet, `/quest-forge visual-theme`, 2026-12-24
**Generalization test**: Every Quest with a UI that takes the default tokens has the same limit.
**Status**: open
