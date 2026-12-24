## Proposal: each security setting has a test that fails without it

**Guild**: Testing/QA, Security
**Context**: the sign-in library renews a stateless session by default. Two settings stop it,
each on a different code path, and a test of one path passed with the other setting removed.
**Proposed rule**: when a requirement rests on a library setting that overrides a default, one
test must fail when that setting alone is removed or reverted. Verify this once, when written.
**Evidence**: subiualombet, 2026-12-24.
**Generalization test**: any Quest that configures authentication, cookies, headers or rate limits
through a library can believe a setting is covered when it is not.
**Status**: open
