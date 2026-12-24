## Proposal: Prove a development-only gate on the built app

**Guild**: Security, Testing/QA
**Context**: `test-sign-in` opens a second sign-in that only local development may offer. The gate
relies on the bundler replacing `process.env.NODE_ENV` when it builds. It replaces that expression
only: a computed read (`process.env[name]`) returned the value the built app was started with.
Unit tests run unbuilt code and cannot tell the two apart.
**Proposed rule**: A feature that must not exist in a published app is gated by the expression the
bundler fixes at build time, and a blocking CI step sends the built app what only development would
accept, then expects a refusal.
**Evidence**: subiualombet, `/quest-forge test-sign-in`, 2026-12-24. Next.js 16.5.3.
**Generalization test**: Any Quest with a development-only shortcut (test login, seed route, debug
panel) has the same risk, whatever its domain or scale.
**Status**: open
