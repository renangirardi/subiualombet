## Proposal: Replace "Vercel Postgres" with Neon from the Marketplace

**Guild**: Data, through the stack profile (`guilds/stack/database.md`, "Database and ORM")
**Context**: The profile names Vercel Postgres as the default database. Vercel's documentation says
"Vercel Postgres is no longer available" and lists Neon, among others, in its Marketplace
(https://vercel.com/docs/postgres, checked on 2026-12-23).
**Proposed rule**: The default database is Neon, added to the Vercel project from the Marketplace.
The profile also states the free plan's limits that affect design: 100 CU-hours a month per project,
suspension after 5 idle minutes, and 10 branches per project. Preview branches are created per Git
branch and can outlive a PR by months, so the profile asks for their cleanup.
**Evidence**: subiualombet, 2026-12-23, at design time; not yet seen running.
**Generalization test**: Any Quest on this profile with a database is told to use a product that can
no longer be created, whatever its domain.
**Status**: open
