## Proposal: Substitute for a person's missing photo

**Guild**: UX/Frontend
**Context**: `friend-avatar` had to settle what stands in for a photo that is missing or fails to
load. No Guild covers it.
**Proposed rule**: An app that shows people's photos has one component for them, with a substitute
drawn locally in the same box, so the layout does not move. Its color, if any, comes from a stable
record id, never from a name or a list position that can change, and is never the only cue. Its
text pairs have contrast rows. No outside avatar service is used without the developer's approval.
**Evidence**: subiualombet, `/quest-forge friend-avatar`, 2026-12-24
**Generalization test**: any app with user accounts has people without a photo, and photo addresses
that stop working; none of the rule depends on this Quest's theme or size.
**Status**: open
