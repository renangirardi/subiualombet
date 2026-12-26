## Entry: Local CI misses the migration check

- **Logged by**: Sentinel, `/quest-forge name-removal`.
- **What was observed**: CI runs `scripts/checkMigrations.mjs` on a pull request, but
  `scripts/checkCi.mjs`, which says it is kept in step with CI, does not. In `name-removal` a change
  to one comment of `prisma/schema.prisma`, with no migration, passed the implementation step and
  fails that check.
- **Why it wasn't escalated as a Guild proposal**: the rule exists (Testing/QA, "Reporting at the
  Checkpoint": one script keeps the list in step with CI). This Quest's script fell behind it.
- **Suggested next step**: add the check to `checkCi.mjs`, and decide whether it
  ignores comment-only changes of the schema.
- **In `name-removal`**: the comment was put back, and `unlisted-death` updates it with its
  migration.
- **Status**: logged, not yet reviewed.
