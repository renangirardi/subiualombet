## Proposal: A destructive request names the exact record the user saw

**Guild**: Data, Product/Ideation
**Context**: `draft-undo` deletes the draft of a year. The year is unique, but after a deletion the
same year can hold a new draft. A page opened earlier would then delete the newer one.
**Proposed rule**: When a record can be deleted and created again under the same natural key (a
year, a slug, a name), a request to delete or overwrite it also carries something that identifies
the version shown to the user (id, creation moment or version). The server matches both in one
statement, and the Feature Brief says what the user sees when the record was replaced. A test sends
the stale request after the replacement.
**Evidence**: subiualombet, 2026-12-25, `docs/features/draft-undo.md`, criterion 3; and
`docs/features/pick-correction.md`, criterion 4: an overwrite that sends the value the user saw
**Generalization test**: Any app with stale tabs or several users and reusable keys has this case,
whatever the data is.
**Status**: open
