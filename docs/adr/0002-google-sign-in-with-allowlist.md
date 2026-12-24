# ADR 0002: Google sign-in with an allowlist

## Status
Accepted
Confirmed by the developer at /quest-embark, Loremaster Checkpoint, 2026-12-23.

## Context
Only four known people may enter, each with their own Google account, at no cost. Their addresses
must not be committed. No Guild defines an authentication standard. The alternatives considered:

- **Better Auth**: runs inside the app. Stable (1.7.32), supports Next.js 14-16 and Google, and can
  keep the session in a cookie without a database
  (https://www.better-auth.com/docs/concepts/session-management).
- **Auth.js** (`next-auth`): comparable. Its stable version is 4.24.15; version 5, which its own
  install page recommends, is still beta. That page says the project "is now part of Better Auth"
  and links a migration guide
  (https://authjs.dev/getting-started/installation?framework=Next.js).
- **Hosted service** (Clerk, Auth0): another account and free plan, with user management that four
  fixed people do not need.
- **Hand-written OAuth**: no dependency, but security code to maintain.

The session could also live in the existing Postgres. That adds Better Auth's own tables to the
schema and a stored copy of Google's tokens. Its main gain, cancelling one session, is not needed:
the allowlist is checked on every request.

Versions and library facts were checked on 2026-12-23.

## Decision
Use the stable release of Better Auth, with Google as the only provider and a stateless session in
a protected, HTTP-only cookie. `ALLOWED_EMAILS`, an environment variable, holds the four addresses.
The list and Google's verified flag are checked at sign-in and again on every request that reads
or changes data. `lib/auth/` creates the `users` row, by email, on the first request that passes.

A test sign-in exists only when `NODE_ENV` is `development`, to play the four friends locally. It
uses its own cookie, outside Better Auth, which every built version ignores.

> Note, 2026-12-24 (`google-sign-in`): refined, not reversed. A session lasts 30 days from sign-in
> and use does not renew it. The `users` row arrives with `friend-records` and the test sign-in with
> `test-sign-in`. The API details below are confirmed: a hook refuses an address at every sign-in.
> The results are in `docs/architecture.md`, "Better Auth settings to keep".

## Consequences
- Easier: no authentication tables and no extra service. Removing an address blocks it on the next
  request.
- Harder: one session cannot be cancelled alone. Changing the secret signs everyone out.
- Details of the library's API are confirmed at the scaffold (`docs/architecture.md`, "To confirm
  at the scaffold"). If no hook can refuse an address at every sign-in, this ADR is reopened.
- Harder: changing an address needs a new value on Vercel and a redeploy. The new address counts
  as a new user, so an existing season needs a manual database change.
- Sign-in does not work on preview addresses, which Google does not know. Signed-in screens are
  reviewed locally.
- Only `lib/auth/` and the sign-in route know the library, so replacing it stays contained.
