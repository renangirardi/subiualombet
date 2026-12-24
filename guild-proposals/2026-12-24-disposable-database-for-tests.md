## Proposal: database tests use a disposable local database and never skip in CI

**Guild**: Testing/QA, Data
**Context**: rules settled by unique constraints and conditional updates need a real database. No
Guild says which one tests use, or what happens on a computer that cannot start one.
**Proposed rule**: tests that need a real database run against a disposable local one, read from
their own variable and never from the app's connection string. They refuse any host that is not
local. Without a database they are skipped with a warning locally, and fail the run in CI.
**Evidence**: subiualombet, `friend-records`, 2026-12-24.
**Generalization test**: any Quest with a database has tests that write and delete rows, and the
app's connection string may point to a shared or production database.
**Status**: open
