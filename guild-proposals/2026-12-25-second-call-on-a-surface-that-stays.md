## Proposal: a surface that stays after a call is tested through a second call

**Guild**: Testing/QA
**Context**: `pick-correction` reused the 10-second "stalled" state of a confirmation dialog that
closes on every answer, in a dialog that stays open on a problem. The state was never reset, so
after one slow call the next one was not held. Every test of a single call passed.
**Proposed rule**: a form or dialog that stays on screen after an asynchronous call has a test
that makes a second call in it, checking the pending state again, after a slow or failed first one.
**Evidence**: subiualombet, `pick-correction`, 2026-12-25.
**Generalization test**: any Quest with a retry in place can keep state from the first call,
whatever its data or stack.
**Status**: open
