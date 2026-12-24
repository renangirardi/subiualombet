## Proposal: Substitute for a person's missing photo

**Guild**: UX/Frontend
**Context**: `friend-avatar` had to settle what stands in for a photo that is missing or fails to
load. No Guild covers it.
**Proposed rule**: An app that shows people's photos has one component for them, with a substitute
drawn locally in the same box, so the layout does not move. If it is colored, the Feature Brief
says what the color comes from, what would change it and whether two people may share one; the
color is never the only cue. Its text pairs have contrast rows. No outside avatar
service is used without the developer's approval.
**Evidence**: subiualombet, `/quest-forge friend-avatar`, 2026-12-24. Herald proposed a color from
the record's id, which people may share. The developer chose one color for each of the four friends,
from their place in a fixed list, so the source of the color is a product choice, not a rule.
**Generalization test**: any app with user accounts has people without a photo, and photo addresses
that stop working; none of the rule depends on this Quest's theme or size.
**Status**: open
