## Proposal: Changes that arrive by themselves leave the user's work alone

**Guild**: UX/Frontend
**Context**: the draft page of `live-draft-room` changes while a friend types or has a dialog
open. No rule covered what an update may touch, or how it is announced.
**Proposed rule**: content that changes without a user action never discards typed text, closes
a dialog or scrolls; moves focus only if the focused element left the page; and is announced
through one status region, after any open modal dialog closes.
**Evidence**: subiualombet, 2026-12-25; again in `live-home`, where an update would have removed an
open confirmation together with its section. In `pick-announcement` (2026-12-26) the update itself
opens a modal dialog, by request: it waits for any open dialog, gives the focus back on closing, and
replaces the status announcement, so that nothing is read twice. The rule needs that exception.
**Generalization test**: any page with live data has the same text, dialog, focus, scroll and
screen-reader hazards, whatever brings the data.
**Status**: open
