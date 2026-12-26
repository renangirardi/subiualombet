## Entry: The accessibility gate has never run

- **Logged by**: Scribe, `/quest-ship`
- **What was observed**: the GitHub `Accessibility` workflow has 0 runs over 17 pull requests, and
  the first ship went out without it. Likely cause, not confirmed: Vercel creates no GitHub
  deployments for this repository.
- **Why it wasn't escalated as a Guild proposal**: the rule to verify the gate already exists
  (`docs/accessibility.md`, "Gate verification"). What is left is this Quest's setup.
- **Suggested next step**: confirm the cause and fix the workflow's trigger or the Vercel
  connection, before the next feature with a UI.
- **More evidence (Scribe, second `/quest-ship`, 2026-12-26)**: still never run. Seven more features
  with a UI shipped, audited only by hand on a local build.
- **Status**: logged, not yet reviewed.
