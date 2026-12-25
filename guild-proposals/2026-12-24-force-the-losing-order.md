## Proposal: a concurrency test forces the order that would break the rule

**Guild**: Testing/QA
**Context**: with the condition on the write removed, tests that only started calls together
still passed for one of the two call orders. Holding the newer write uncommitted until the older
call waited on its lock made the failure certain.
**Proposed rule**: a rule that depends on which of two concurrent writes ends last has a test that
forces the losing order (for a database, an open transaction and a wait for the blocked call), not
only calls started at once.
**Evidence**: subiualombet, `friend-records`, 2026-12-24. `draft-picks`, 2026-12-25: a trigger held
each action's own transaction on an advisory lock until the second was seen waiting.
**Generalization test**: any Quest with concurrent writes can get a passing run from a lucky
order, whatever its data or scale.
**Status**: open
