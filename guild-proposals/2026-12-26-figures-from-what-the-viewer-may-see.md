## Proposal: Compute a figure from what its viewer may see

**Guild**: Security, Product/Ideation
**Context**: The scoreboard gives 2 points for a captain and 1 for any other pick. A friend who has
not chosen yet may not know the others' captains, but a total, an order, a tie or a winner computed
from all the data would tell. Hiding the captain's name alone is not enough.
**Proposed rule**: When a total, count, order or status depends on data that some viewers may not
see, compute it, for each viewer, from the data already reduced to what that viewer may see, never
from the full data. A note saying that something is left out must not depend on the hidden value.
The Brief states what such a viewer sees instead, and a test compares all that the server sends for
two different hidden values.
**Evidence**: subiualombet, `/quest-forge scoreboard`, 2026-12-26. Again in `scoreboard-image`, same
day: a picture sent to a group is seen by people other than its maker, so what leaves the app is
bound by what every possible recipient may see, not by what the maker may see.
**Generalization test**: Any app with roles or private records meets it: a team total that reveals
one salary, a result count that reveals a private document, an average that reveals one vote.
**Status**: open
