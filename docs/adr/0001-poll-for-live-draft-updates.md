# ADR 0001: Poll for live draft updates

## Status
Accepted
Confirmed by the developer at /quest-embark, Loremaster Checkpoint, 2026-12-23.

## Context
A pick must appear on the other three screens within 5 seconds, without a reload, on free plans.
Four people use the draft, for about an hour a year. The alternatives considered:

- **Polling**: each screen asks for the season state every 2 seconds. No new service.
- **Server-Sent Events**: the server keeps a response open. Vercel functions have a maximum
  duration, so screens must reconnect, and the function still has to poll the database or listen
  to it, because the four connections may be on different instances.
- **Realtime service** (Pusher, Ably, Supabase Realtime): updates arrive almost instantly, at the
  cost of another account, more secrets, another free plan to track, and private channels to
  authorize. It would still need a full refresh after a lost connection.

## Decision
Poll `GET /api/seasons/[year]` every 2 seconds while the draft screen is visible and the draft is
not over. Each response is the full state. `hooks/` contains the whole mechanism.

## Consequences
- Easier: no extra service or cost. A lost connection repairs itself on the next request.
- Harder: updates take up to about 2 seconds, so a shared animation will not be simultaneous on
  all screens. Requests continue even when nothing changes.
- Uses under 1% of Vercel's free monthly function invocations per draft hour, checked on
  2026-12-23 (`docs/architecture.md`, claim 2).
- Revisit if `live-draft-room` asks for instant effects, such as seeing a friend type. The change
  would be limited to `hooks/` and one publish call after each write.
