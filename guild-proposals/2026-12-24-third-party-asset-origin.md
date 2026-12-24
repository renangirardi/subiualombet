## Proposal: A committed third-party asset records its origin

**Guild**: Security, Documentation
**Context**: The Google "G" was copied from an Apache-2.0 repository with its source only in a
comment, and no licence notice. The review found it.
**Proposed rule**: A change that commits an image, font, sound or other file made by someone else
records its source, version and licence in `THIRD_PARTY_NOTICES.md`, in the same change.
**Evidence**: subiualombet, `/quest-forge visual-theme`, 2026-12-24
**Generalization test**: Any Quest that copies an outside file into its repository takes on that
file's licence terms, whatever the app does.
**Status**: open
