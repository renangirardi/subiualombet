## Proposal: route only the library endpoints the app uses

**Guild**: Security
**Context**: the sign-in library's catch-all route published every endpoint it has, while the app
needed only the OAuth callback. An upgrade could have added more without anyone noticing.
**Proposed rule**: a library that ships its own HTTP API gets a public route only for the endpoints
the app uses, never a catch-all with a list of denied paths.
**Evidence**: subiualombet, 2026-12-24.
**Generalization test**: any Quest that mounts an authentication, payment, upload or admin library
publishes whatever its handler serves.
**Status**: open
