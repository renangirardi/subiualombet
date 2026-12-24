## Proposal: pin the newest major the toolchain supports

**Guild**: Code Style, Ops/Infra
**Context**: at the scaffold the registry's `latest` of TypeScript (7.1) is outside
typescript-eslint's peer range, ESLint's (10) is outside the React and jsx-a11y plugins' ranges,
and the Prisma CLI's (8) has no `@prisma/client` release to match.
**Proposed rule**: "latest stable" means the newest major that the tools depending on it declare
support for. Record each held-back major and have `dependabot.yml` ignore its major updates.
**Evidence**: subiualombet, 2026-12-23.
**Generalization test**: any scaffold can meet a new major ahead of its plugins; without the rule
each agent decides alone, or the install fails.
**Status**: open
