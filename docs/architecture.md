# Architecture: subiualombet

Current design, written by Loremaster at `/quest-embark` on 2026-12-23, updated on 2026-12-24 for
`google-sign-in`, `friend-records` and `visual-theme`, and on 2027-01-01 for `extra-round`.
Requirements are in `docs/quest-brief.md`; modules are in `docs/codemap.md`.

## Language exception
All text the app shows to its users is in **Brazilian Portuguese**. Code, identifiers, comments,
commits and documentation stay in English. This is an exception to the Code Style Guild's
"Language" rule, approved by the developer on 2026-12-23.

- Interface text lives only in `lib/messages/`, so Portuguese found anywhere else is a leak. Test
  strings that quote the interface are allowed.
- The API returns English error codes; the interface turns them into Portuguese messages.
- The root layout sets `lang="pt-BR"`.

## Stack
The installed profile, `guilds/stack/build.md`: Next.js (App Router) with TypeScript in `strict`
mode, on Vercel. One deployable app, with no separate backend. The developer confirmed the stack by
approving the Brief.

| Need | Choice |
| --- | --- |
| Server-side logic | Next.js Route Handlers under `app/api/` |
| Database | Postgres on Neon, connected through Vercel, with Prisma |
| Sign-in | Google through Better Auth, stateless cookie session (ADR 0002) |
| Live updates | Polling every 2 seconds (ADR 0001) |
| Validation | Zod, at every API route and for environment variables |
| Styling | CSS Modules reading CSS variables generated from `styles/tokens.ts` |

Exact versions are chosen at the scaffold: the latest stable release of each, checked then.

## Persistence
A server-side database is needed: four people on different devices share one draft, and the lists
must last all year. Postgres with Prisma is the Data Guild's default. Naming, UUID keys and
timestamps follow that Guild.

### Tables
- **`users`**: `email` (unique), `name`, `image_url`, `signed_in_at`.
- **`seasons`**: `year` (unique), `started_by_user_id`.
- **`season_players`**: `season_id`, `user_id`, `position` (1-4), `captain_pick_id` (nullable).
  Unique (`season_id`, `user_id`) and unique (`season_id`, `position`).
- **`picks`**: `season_id`, `season_player_id`, `number` (1-64), `extra_round_id` (above 20 only),
  `name`, `normalized_name`. Unique (`season_id`, `number`) and (`season_id`, `normalized_name`).
- **`extra_rounds`**: `season_id`, `number` (round 6-16), `dry_month` (1-11), `opened_by_user_id`.
  Unique (`season_id`, `number`) and (`season_id`, `dry_month`). A pick blocks its deletion.

Rules of the model:
- A pick's `number` is the turn number across the whole draft, not within one list.
- `name` is stored as typed. `normalized_name` is lower case, without accents, trimmed, with
  repeated spaces collapsed. It exists only to detect duplicates.
- Whose turn it is, the round, and whether a turn is pending are computed from the order, the
  number of picks, the number of extra rounds and the date: extra rounds close when the year ends
  in `America/Sao_Paulo`. The initial draft is over at 20 picks, for good. None of this is stored,
  so it cannot disagree with the picks.
- Picks are never deleted and never change owner. The integrity rules below rely on this.

## Draft integrity under simultaneous requests
The server decides; the browser only proposes. Unique constraints settle races. Only opening and
cancelling an extra round, which alone write `extra_rounds`, first lock the season's row.
- **One draft per year, one order**: the season and its four players are created in one
  transaction. A second start hits the unique `year` and returns the existing draft.
- **Random order**: shuffled on the server with a cryptographic random source, then never changed.
- **Only the friend on turn picks**: the owner of turn `n` is a pure function of `n` and the
  order. Anyone else is refused.
- **One name per turn**: unique (`season_id`, `number`). Of two simultaneous picks, one is saved.
- **No duplicate names**: unique (`season_id`, `normalized_name`), for picks and corrections.
- **Five names each**, in 20 turns, plus one per extra round: each round gives a friend one turn.
- **Only the author corrects**: the update applies only to a pick of the signed-in friend.
- **Final captain**: allowed after pick 20, for an own pick of turns 1 to 20, by an update that
  applies only while `captain_pick_id` is null.

**The browser sends the turn number with each pick.** In a snake draft the last friend of a round
also opens the next one, so two turns in a row belong to the same person. Without the number, a
double tap or a retry on a bad connection could be taken as the second turn. The server therefore:
- refuses a number that is not the next turn, and the screen refreshes;
- answers success, saving nothing, when the same friend resends the same name for a turn already
  saved.

Constraint violations are translated into error codes (`NAME_TAKEN`, `NOT_YOUR_TURN`, and so on),
never returned raw. Each constraint has a test that sends the competing requests against a real
Postgres database, because a fake client cannot prove these rules. That database is disposable:
a container in CI's unit test step, Docker on the developer's computer (without it, only these
tests are skipped there), and never Neon.

## Live updates
Every open draft screen asks the server for the full season state every **2 seconds** (ADR 0001).
The normal delay is up to 2 seconds plus one request, and one failed request still fits in the
5-second limit.

- Polling runs only while the tab is visible and the draft is waiting to start or in progress. It
  refreshes at once when the tab becomes visible again.
- It stops when no turn is pending. Other pages load once and refresh when the tab regains focus.
- After 30 minutes with no change it pauses and offers a button to resume, so a forgotten tab does
  not use up the free plans.
- The response is never cached. A pick also returns the new state, so its author sees it at once.
- `hooks/` is the only code that knows updates arrive by polling. A realtime service could replace
  it without touching the rules, the database or the screens.

Estimated load: four screens for one hour make about 7,200 requests.

## API
All routes except sign-in and health require one of the four friends.

| Route | Purpose |
| --- | --- |
| `GET /api/seasons/[year]` | Full state: friends, order, picks, turn, captains |
| `POST /api/seasons` | Start the draft of a year |
| `POST /api/seasons/[year]/picks` | Save a pick: `number` and `name` |
| `PATCH /api/picks/[id]` | Correct the spelling of an own pick |
| `PUT /api/seasons/[year]/captain` | Set the final captain |
| `/api/auth/callback/google` | Return from Google, handled by Better Auth |
| `GET /api/health` | Public health check, with a database query; see "Operations" |

## Access and privacy
- Google is the only way in. The app requests only the basic scopes (`openid email profile`).
- `ALLOWED_EMAILS` holds the four addresses, separated by commas. It is an environment variable on
  Vercel and in the local, ignored `.env.local`; `.env.example` lists only its name. The app
  refuses every sign-in unless it holds exactly four valid addresses.
- Sign-in requires an address Google reports as verified and present in the list. Anyone else is
  refused before a session exists.
- Every protected page and route calls **`getSignedInFriend`** (`lib/auth/`). On each call it checks
  the session, the verified flag **and** the list again on the server, and returns the friend's
  record id, email, name and photo address, or null. Removing an address takes effect on the next
  request. A database failure is an error of its own, never null.
- The session is **stateless**: a protected, HTTP-only cookie, with no Better Auth tables. One
  session cannot be cancelled alone; removing the address blocks a friend, and changing
  `BETTER_AUTH_SECRET` signs everyone out. Sign-out covers the current browser only.
- **A session lasts 30 days from sign-in, and use does not renew it** (developer's decision,
  2026-12-24). See "Better Auth settings to keep".
- **`/` is the landing page after sign-in** until the season pages exist. It calls the check itself
  and shows the sign-in button to anyone who does not pass.
- **`users` rows are written only by `lib/auth/`**, not by Better Auth. After the checks above,
  the first protected request of a friend creates the row by unique `email`, or finds it. The app
  never uses Better Auth's own user id, which has no database behind it and may change.
- **Name and photo follow the most recent sign-in** (`signed_in_at`). The update's own condition
  enforces it, so an older session on another device never brings old values back.
- **The photo is requested by the browser from its own host**, with no referrer, never through
  Next.js image optimization. Only its `https` address is stored.
- The draft can start only when all four listed addresses have a `users` row. Sign-in leads
  straight to a protected page, so this means each friend has signed in at least once.
- Email addresses are never logged, never sent to the browser in season data, and never committed.
- Pages tell search engines not to index them.

### Test sign-in for development
Not built yet: it arrives with `test-sign-in`, before `draft-order`.

One developer cannot test a four-person draft with one Google account. In local development only
(`NODE_ENV` is `development`), the sign-in page also offers the four addresses of the local
`ALLOWED_EMAILS`, which are made up. Better Auth is not involved: choosing one sets a separate
development cookie, which `lib/auth/` reads as a verified identity. The list check and the `users`
row then work as for Google. Four browser profiles play the four friends.

Every built version runs with `NODE_ENV` set to `production`, previews included. There, the action
that sets the cookie refuses and the cookie is ignored. Tests prove both, and one sends the cookie
to the built app and expects a refusal.

### Better Auth settings to keep
Checked against the installed 1.7.32. Check them again when upgrading it; `lib/auth/` has the tests.
- **No renewal** needs both `session.disableSessionRefresh: true` and
  `cookieCache.refreshCache: false`. They cover different code paths, and a stateless session is
  renewed by default.
- **`session.createdAt` is the original sign-in time**, because nothing renews a session.
  `signed_in_at` comes from it.
- **`mapProfileToUser`** sends an empty photo when Google sends none. Without it, a server
  instance that saw an earlier sign-in keeps the old photo.
- **`user.validateUserInfo`** refuses an address at every sign-in, before a session exists.
- **Disabled**: `/update-user`, and sign-in with a Google ID token sent straight to the API.
  No other library endpoint has a public route.
  Changing the email is off by default and must stay off, because the list check relies on it.
- **Google's tokens are not kept**: no account cookie, and the tokens are dropped before storage.
- The sign-in state and the session live only in cookies, so any server instance can handle them.
- The sign-in and sign-out buttons are server actions: Next.js's origin check, not Better Auth's,
  stops other sites from calling them, so `experimental.serverActions.allowedOrigins` must stay
  unset. No automated test covers this. Warden checked the built app on 2026-12-24: both actions
  refused foreign and `null` origins; sign-in with no `Origin` header was accepted, with a warning.

## Environments

| Environment | Database | Sign-in |
| --- | --- | --- |
| Local | A separate Neon `dev` branch | Test sign-in, and Google |
| Preview (one per PR) | A Neon branch per PR | None: only signed-out pages can be reviewed |
| Staged production | Production | None on its own URL |
| Production | Production | Google |

- Google accepts only redirect addresses registered in advance, and preview addresses change. So
  signed-in screens are reviewed locally, before merge.
- Preview databases may be copies of production. For this reason previews get no Google
  credentials and a different `BETTER_AUTH_SECRET`, so a production session does not work there.
- `BETTER_AUTH_URL` is the fixed address of each environment that has Google sign-in: local and
  production.
- **Missing or invalid sign-in variables disable sign-in; they do not crash the app**, so previews
  and CI keep working. Everyone is signed out, the button leads to a general error, and
  `/api/auth/callback/google` answers 503. An invalid `ALLOWED_EMAILS` refuses everyone and is
  logged.
- The local `DATABASE_URL` must point to the `dev` branch, never to production.
- **Staged production**: merging to `main` does not change the live app. The developer turns off
  "Auto-assign Custom Production Domains" on Vercel, and `/quest-ship` promotes the staged
  deployment. Signed-in pages are checked right after promotion.
- The accessibility audit (CI step 11) sees only signed-out pages. Signed-in screens rely on the
  component accessibility tests and a local Lighthouse run recorded in `docs/accessibility.md`.
- Functions and database run in the same region: São Paulo (`gru1` on Vercel, `aws-sa-east-1` on
  Neon) if both free plans offer it, otherwise the same US East region.

## Operations
- **Migrations** run in the Vercel build, before `next build` (ADR 0003).
- **Fonts**: `next build` downloads Grandstander and Google Sans from Google, and the app serves
  them itself. If that download proves unreliable, commit the files and use `next/font/local`.
- **Database time limits**: connecting, and each query of the app, fail after 5 seconds
  (`lib/db/getDb.ts`). The server may still finish a statement it received. Migrations have no
  limit.
- **Uptime check**: an external monitor polls `/api/health` every 5 minutes, but the app and the
  database are really checked about every **60 minutes**. A healthy answer is kept in Vercel's CDN
  cache for 60 minutes (`s-maxage=3600`); a failure is never cached, so every poll retries until
  recovery. The free database sleeps after 5 idle minutes. Kept awake all month, it would use about
  180 CU-hours of the 100 allowed. This works with any monitor, whatever intervals it offers. A
  check that needs a fresh answer, as in `/quest-ship`, adds a unique query string.
- **Analytics**: `@vercel/analytics` and `@vercel/speed-insights`, as the profile requires.
- **Logs**: JSON lines through `lib/logging/`, with user ids and never emails or names.

## Setup guide
Step-by-step instructions for GitHub, Vercel, Neon, Google sign-in and the uptime monitor are in
**`docs/setup-guide.md`**, linked from the README's "Getting started". Artificer wrote it at the
scaffold, checking each screen and limit against the official pages; later features update it when
they add a variable, a service or a manual check. The developer follows it after the scaffold is
approved and before the first `/quest-forge`.

## Deviations from Guild defaults
For the Checkpoint. The stack, database, ORM, modeling and folder defaults are followed.

| Deviation | Guild | Reason |
| --- | --- | --- |
| Migrations run inside the Vercel build, not as a separate CI job after it | Data | ADR 0003 |
| Health checked every 60 minutes, not 5; other polls are cached | Monitoring | Free DB hours |
| Interface in Brazilian Portuguese | Code Style | Approved on 2026-12-23 |

## Decisions that may need revisiting

| Decision | Backlog entry that may change it |
| --- | --- |
| A draft started by mistake cannot be undone in the app | `draft-order` |
| The starter confirms the year; which year is suggested in December is undecided | `draft-order` |
| 4 friends, 5 names, 11 extra rounds: constants in `lib/draft/` | `draft-order`, `season-history` |
| An absent friend stops the draft: no skip and no substitute | `draft-picks`, `live-draft-room` |
| Polling, and its pause after 30 idle minutes | `live-draft-room`, `notifications` |
| Only spelling is normalized; punctuation counts as a difference | `draft-picks` |
| A friend is identified by email, so a new address becomes a new user | `google-sign-in` |
| Name and photo come from the Google account; there are no nicknames | `visual-theme` |
| The icon set and illustration source are not chosen | `icon-set`, `welcome-illustration` |
| Signed-in pages cannot be reviewed on previews | `google-sign-in` |

### Room left for later features
Nothing below is built or modeled now.
- **`death-record`, `unlisted-death`**: a new `deaths` table with the season, name, date, who
  recorded it and an optional pick. A later spelling correction does not break the link.
- **`scoreboard`**: computed from picks, captains and deaths, not stored.
- **`season-history`**: every table already belongs to a season. Importing lists from years played
  on WhatsApp would need picks with no draft order, which this model does not cover.
- **`notifications`**: polling cannot reach a closed app; this needs a push or email decision.
- Default dates use the `America/Sao_Paulo` time zone, not the server's.

## External claims
Checked on official pages on 2026-12-23, except where marked **to confirm**.

1. **True.** Vercel's Hobby plan is for "personal or non-commercial use", which this app is
   (https://vercel.com/legal/terms).
2. **True.** Hobby includes, per month, 1,000,000 function invocations, 4 CPU-hours, 360 GB-hours of
   memory and 1,000,000 CDN requests. A draft hour uses under 1% of the invocations. Exceeding a
   limit can pause the feature for 30 days (https://vercel.com/docs/plans/hobby).
3. **True.** Neon Free has 1 GB of storage and 100 CU-hours a month per project
   (https://neon.com/docs/introduction/plans).
4. **True.** "Vercel Postgres is no longer available"; the Marketplace offers Neon
   (https://vercel.com/docs/postgres). The profile's text is out of date (`guild-proposals/`).
5. **True.** Neon Free suspends after 5 idle minutes, and this cannot be changed (Neon's docs).
6. **Mostly true.** Neon Free allows 10 branches per project, with one preview branch per Git
   branch, not per deployment. Production and `dev` use two of them (Neon's docs).
7. **True for review and limits.** With only the basic scopes, the test-user list and the 7-day
   expiry do not apply (https://support.google.com/cloud/answer/15549945). **To confirm** at setup:
   that it is free. This is expected, but no page read states a price. If false: reopen ADR 0002.
8. **True.** Google rejects wildcard redirect addresses (Google's docs).
9. **Replaced.** Auth.js is now part of Better Auth, whose stable 1.7.32 supports Next.js 14-16;
   stable Next.js is 16.5.3 (npm, and ADR 0002).
10. **To confirm** at setup: Hobby allows turning off automatic domain assignment and promoting a
    deployment. Vercel's docs name no plan restriction, and do not mention Hobby. If false: every
    merge goes live, and `guilds/ops-infra/pipeline-cases.md` applies.
11. **To confirm** at setup: both free plans offer São Paulo. Both providers list the region, and
    Hobby gets a single one. If false: both use US East, with slower requests.
12. **No longer needed.** UptimeRobot's Free plan checks every 5 minutes (its help pages). Whether
    it allows 60 is not stated, so "Operations" does not depend on it.
13. **True.** On GitHub Free, protected branches and rulesets exist only in public repositories
    (GitHub's docs).
14. **To confirm** at setup, new and from memory: Vercel's CDN caches a function's answer that sends
    `s-maxage`, and starts empty on each deployment. If false: the health route needs another way
    to limit its database queries.

## Architecture decision records
- `docs/adr/0001-poll-for-live-draft-updates.md` — Accepted
- `docs/adr/0002-google-sign-in-with-allowlist.md` — Accepted, with a note of 2026-12-24
- `docs/adr/0003-run-migrations-in-the-vercel-build.md` — Accepted
