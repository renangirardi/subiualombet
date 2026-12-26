## Proposal: flush effects before asserting on what they do

**Guild**: Testing/QA (stack profile, test recipes, "Effect cleanup")
**Context**: a test waited for a field's value with `waitFor` and then asserted the focus, which
an effect moves. It failed 3 times in 40 runs under parallel load. The recipe names cleanup only.
**Proposed rule**: a test asserting on anything a passive effect does, or must not do, waits for
it or flushes (`await act(async () => {})`) after a `waitFor` or `findBy*` on something else.
**Evidence**: subiualombet, `name-register`, 2026-12-26.
**Generalization test**: any React Quest that asserts on focus or another effect after an
asynchronous update has this race, whatever its data or scale.
**Status**: open
