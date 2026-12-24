## Proposal: an assertion of absence has a positive control

**Guild**: Testing/QA
**Context**: a helper that read the offered buttons from the markup matched nothing, because the
attributes came in another order. Every "nothing is offered" assertion passed; only a test
expecting some buttons exposed it. "Asserting that something is absent" covers timing only.
**Proposed rule**: a test that asserts something is not there reads it with a query that another
test, or an earlier step of the same one, shows finding it when it is there.
**Evidence**: subiualombet, `/quest-forge test-sign-in`, 2026-12-24.
**Generalization test**: any Quest that tests refusals, hidden content or logs without personal
data can pass with a query that never matches.
**Status**: open
