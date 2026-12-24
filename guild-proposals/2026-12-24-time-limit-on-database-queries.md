## Proposal: every database query has a time limit that also frees its connection

**Guild**: Data
**Context**: only connecting had a limit, so a locked table left the page with no response. A
client-side limit alone then returned a connection to the pool with its transaction still open.
**Proposed rule**: the app's shared database client limits connecting and each query, and a
connection whose query timed out is closed, not reused. Migrations are not limited.
**Evidence**: subiualombet, `friend-records`, 2026-12-24.
**Generalization test**: any Quest with a server-side database can meet a database that accepts
connections and does not answer, whatever its data or scale.
**Status**: open
