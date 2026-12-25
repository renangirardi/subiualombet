## Proposal: Clean typed text before storing it

**Guild**: Data, Security
**Context**: `draft-picks` stores a name typed by hand and refuses duplicates. "Stored as typed"
left open what the same letters in another Unicode form, invisible characters or a zero byte would
do: the first two hide a duplicate, and Postgres refuses the last one in a text column.
**Proposed rule**: A Brief that stores a short typed text states how it is cleaned before the
length check: Unicode NFC, runs of white space made one space, control and invisible format
characters removed, ends trimmed. It also states the unit the length is counted in, so that the
form, the server and the database check agree. Longer texts may keep line breaks, and say so.
**Evidence**: subiualombet, `/quest-forge draft-picks`, 2026-12-25. Built and tested in `draft-picks`
(`lib/draft/pickName.test.ts`).
**Generalization test**: Any Quest that stores names, titles or labels meets the same characters,
whatever its subject.
**Status**: open
