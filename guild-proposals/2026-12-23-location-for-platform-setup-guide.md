## Proposal: Location for the platform setup guide

**Guild**: AI/Agents ("Standard agent output locations"), Documentation ("README format")
**Context**: The developer had nothing set up on the host and asked for step-by-step guidance. No
Guild says which document holds account and service setup, or which agent writes it.
**Proposed rule**: When a Quest needs manual setup on external services, Artificer writes
`docs/setup-guide.md` during the scaffold, linked from the README's "Getting started", and updates
it with each feature that adds a service or a variable.
**Evidence**: subiualombet, 2026-12-23
**Generalization test**: Any hosted Quest has manual steps on its host, repository and external
services, whatever its domain.
**Status**: open
