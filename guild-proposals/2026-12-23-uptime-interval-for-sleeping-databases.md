## Proposal: Uptime interval for databases that sleep

**Guild**: Monitoring ("Alerts"), Data ("Dependency-aware healthcheck")
**Context**: The Monitoring Guild polls `/api/health` every 5 minutes, and the Data Guild makes
that route query the database. A free database that sleeps after about 5 idle minutes would never
sleep, and would use up its monthly free hours with no real visitors. Neon Free allows 100 CU-hours
a month; awake all month at 0.25 CU, it uses about 180
(https://neon.com/docs/introduction/plans, checked on 2026-12-23).
**Proposed rule**: When the database suspends itself on idle and its plan limits active hours, the
database is queried much less often than the suspend time (for example every 60 minutes), and
`docs/architecture.md` states how. Either the monitor's interval is longer, or it stays at 5
minutes and healthy answers are cached, never failures. A free monitor may not offer the first.
**Evidence**: subiualombet, 2026-12-23, at design time; not yet seen running.
**Generalization test**: Any Quest using the default stack's free database and the default monitor
has the same conflict, whatever its domain.
**Status**: open
