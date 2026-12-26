## Proposal: Focus when an update removes the focused control

**Guild**: UX/Frontend
**Context**: a page that arrives again, or a live update, can remove the button that has the focus,
which then falls to the document. It happened in the pick list and, in `name-removal`, on `/names`
while a registration is on its way. Feature Briefs set focus for the friend's own action only.
**Proposed rule**: when anything other than the user's own action on it removes the focused
control, focus moves to a named control near it, never to the document. Focus elsewhere stays.
**Evidence**: subiualombet, `correction-from-list` and `name-removal`, 2026-12-26.
**Generalization test**: any app that updates a page under a keyboard or screen reader user.
**Status**: open
