## Entry: a saved sending can lose its result message

- **Logged by**: Sentinel, `name-register` tests.
- **What was observed**: if the names are saved and the page's read that follows fails, `/names`
  shows the unavailable view and the counts and refused lines are not shown. The Feature Brief
  asks both for the result after a saved sending and for that view when the names cannot be read,
  and does not say which wins. No test covers the two together.
- **Why it wasn't escalated as a Guild proposal**: it is a choice about this page, not a rule.
- **Suggested next step**: the developer accepts it, since sending again is safe, or a later Brief
  says what the page keeps.
- **Status**: accepted by the developer on 2026-12-26, at the `name-register` Sentinel
  Checkpoint: the unavailable view replaces the result.
