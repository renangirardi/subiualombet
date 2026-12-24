## Entry: documents handed off without running the size check

- **Logged by**: Artificer, scaffold
- **What was observed**: `docs/architecture.md` arrived with two lines over 100 characters, so
  `guildhall check`, a blocking CI step, failed on the first run.
- **Why it wasn't escalated as a Guild proposal**: the rule exists; what is missing is running it
  when the document is written.
- **Suggested next step**: maintenance Quest: agents that write documents run `guildhall check`.
- **Status**: logged, not yet reviewed.
