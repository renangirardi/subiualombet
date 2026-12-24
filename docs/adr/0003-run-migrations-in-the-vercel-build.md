# ADR 0003: Run migrations in the Vercel build

## Status
Accepted
Confirmed by the developer at /quest-embark, Loremaster Checkpoint, 2026-12-23.

## Context
The Data Guild asks for a separate CI job that applies migrations after the build step. The jobs
run on GitHub Actions, but the database address of each preview exists only inside Vercel. A
separate job would need a production database secret on GitHub, plus a way to find the address of
each PR's database.

## Decision
The Vercel build runs `prisma migrate deploy` and then `next build`, for previews and production.
Each build migrates the database of its own environment. CI on GitHub still checks that a schema
change comes with its migration.

## Consequences
- Easier: one mechanism for both environments, and no production database secret on GitHub.
- A failed migration fails the build, so there is nothing to promote. The Guild's guarantee, that
  code never goes live against a schema it does not match, still holds.
- Harder: if `next build` fails after the migration, the database is ahead of the live code. The
  same happens between a merge and its promotion. The Guild's rule that migrations stay compatible
  with the previous deploy is what makes this safe, so it cannot be skipped.
- Moving to a separate job later changes only the build script and the CI workflow.
