## Proposal: a test ends every asynchronous action it holds

**Guild**: Testing/QA (stack profile, test recipes)
**Context**: tests of a waiting form held the action's promise to look at the page meanwhile.
The ones that ended without answering left React's transition open, and later tests of the same
file, each with its own render, never left the waiting state: 11 of them failed.
**Proposed rule**: a test that holds an asynchronous action or request answers it before it ends,
also when it asserts only on the waiting state.
**Evidence**: subiualombet, `name-register`, 2026-12-26.
**Generalization test**: any Quest that holds a React transition to test a pending state can leak
it into the next test, whatever its data or scale.
**Status**: open
