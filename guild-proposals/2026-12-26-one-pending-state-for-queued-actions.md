## Proposal: Controls of queued requests share one "on its way" state

**Guild**: UX/Frontend
**Context**: Next.js sends a page's server actions one at a time. Each control tracked only its
own call, so one with no answer held back another in silence: its dialog stayed open, no message.
**Proposed rule**: Where requests are queued, every control that sends one is unavailable, and
looks so, while any of them is on its way.
**Evidence**: subiualombet, 2026-12-26 (`death-record`)
**Generalization test**: Any Quest with two actions on one page meets this with server actions,
whatever its domain.
**Status**: open
