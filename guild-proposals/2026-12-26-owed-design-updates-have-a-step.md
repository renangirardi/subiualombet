## Proposal: A step applies the design updates that features owe

**Guild**: AI/Agents (orchestration), Architecture
**Context**: Feature Briefs that change what `docs/architecture.md` says end with points "owed to
Loremaster". No `/quest-forge` or `/quest-ship` step runs Loremaster, so they pile up and the
document every agent reads drifts from the code.
**Proposed rule**: Each update a feature owes to `docs/architecture.md` is applied by a named step
before that feature's Checkpoint, or at the latest at the next `/quest-ship`.
**Evidence**: subiualombet, 2026-12-26: 14 of the 16 shipped Feature Briefs still owe points at the
first ship.
**Generalization test**: any Quest that adds features after `/quest-embark` changes its design
document, and needs someone whose job is to update it.
**Status**: open
