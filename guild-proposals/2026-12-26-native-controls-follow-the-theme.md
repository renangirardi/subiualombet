## Proposal: A native control on a dark surface declares its color scheme

**Guild**: UX/Frontend
**Context**: The app is dark and declared no `color-scheme`. The browser then draws the parts of
a native date field that CSS does not reach, its calendar icon among them, for a light page.
**Proposed rule**: A native control drawn on a dark surface sets `color-scheme: dark`, and its
by-hand check looks at the parts the browser draws.
**Evidence**: subiualombet, 2026-12-26 (`death-record`)
**Generalization test**: Any Quest with a dark theme and native form controls meets this,
whatever its domain.
**Status**: open
