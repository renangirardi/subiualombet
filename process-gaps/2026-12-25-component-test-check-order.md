## Entry: The component-test check fails between Artificer and Sentinel

- **Logged by**: Artificer, `/quest-forge draft-picks`
- **What was observed**: `lint:project` fails for a new component with state or handlers and no test
  file of its own. In `/quest-forge`, Sentinel writes the feature's tests after Artificer finishes,
  while `guilds/testing-qa/regression.md` ("Reporting at the Checkpoint") says a Checkpoint with a
  failing CI command cannot be approved.
- **Why it wasn't escalated as a Guild proposal**: it is about how the two steps are ordered, not a
  rule for the code.
- **Suggested next step**: say in the Guild or the skill that this one failure is expected at
  Artificer's Checkpoint and must pass at Sentinel's, or have Artificer add a first test file.
- **How it was handled here**: at the coordinator's request, Artificer wrote short first versions of
  `PickField.test.tsx` and `PickProvider.test.tsx` before its Checkpoint; Sentinel extends them.
- **Status**: handled for `draft-picks`; the wording in the Guild or skill is not yet reviewed.
