# Friend records

## Context
The draft needs four known players (`docs/quest-brief.md`, criteria 2 and 4), but sign-in stores
nothing today: a friend exists only in their browser's cookie. This feature gives each friend one
lasting record that orders, picks and captains can point to. It touches `prisma/` (first table),
`lib/db/`, `lib/auth/`, `app/page.tsx` and `lib/messages/`. Design: `docs/architecture.md`,
"Persistence" and "Access and privacy".

## Scope
- The first database table, `users`, with one record per friend, and its migration.
- The access check of `google-sign-in` (`getSignedInFriend`) creates the record on a friend's first
  request that passes, or finds it on later ones. No screen or button is involved.
- The check also returns the record's `id`. Its name and photo address now come from the record, so
  every device of a friend shows the same ones.
- Name and photo follow the friend's **most recent sign-in**. An older session still open on another
  device never brings old values back.
- When the database cannot be reached, a signed-in friend sees a message on `/`, with the sign-out
  button.
- `docs/setup-guide.md`, "Check sign-in with real Google": apply pending migrations first
  (`npx prisma migrate deploy`), because signing in locally now needs the table.
- New interface text is in Brazilian Portuguese, in `lib/messages/`.

**The record**, which later features rely on:

| Field | Values |
| --- | --- |
| `id` | UUID. Never changes. The only reference to a friend that other tables store |
| `email` | Required, unique, valid; stored trimmed and in lower case |
| `name` | As Google reports it, trimmed. Empty when Google sends none; no length limit |
| `image_url` | An `https` address, or null when Google sends none or anything else |
| `signed_in_at` | When the sign-in that supplied the name and photo took place |

`created_at` and `updated_at` follow the Data Guild. Only `lib/auth/` writes this record, through
`lib/db/`. `test-sign-in` will use the same path and is bound by the same values.

**Deletion policy**: the app never deletes a record. An address removed from `ALLOWED_EMAILS` loses
access, but its record stays, so past drafts keep their player.

## Out of scope
- `draft-order`: checking that all four listed addresses have a record before a draft starts, and
  showing who is missing. This feature owns the records; that one counts them, for the addresses
  listed at that moment only.
- `test-sign-in`: the made-up friends and their cookie.
- `live-draft-room`, `season-lists` and `visual-identity`: showing the photo. `/` looks the same
  as today when everything works.
- Nicknames, or editing the name or photo in the app; they come from Google.
- Moving a record to a new address. A new address is a new friend (ADR 0002).
- Copying photos: only the address is stored.

## Acceptance criteria
"Listed" and "verified" mean the same as in `docs/features/google-sign-in.md`. Tests of stored
records use a real, disposable Postgres, never Neon.

1. **First entry creates the record.** With no record stored, `ana@example.com` signs in as "Ana"
   with photo `https://example.com/a.png` and opens `/`. Exactly one record exists, with those
   three values, and the check returns its `id`, email, name and photo address.
   *Existing test changed*: `lib/auth/getSignedInFriend.test.ts:45-49` compares the whole result, so
   it gains `id`. The email, name and photo assertions stay.
2. **Always the same record.** After signing out and in again, and from a second browser, the check
   returns the same `id` and there is still one record. Repeating a request with the same session
   writes nothing: `updated_at` does not change.
3. **The most recent sign-in wins.** Ana signs in on her phone on day 1 as "Ana", then on her laptop
   on day 5 as "Ana Souza" with a new photo. After a laptop request the record holds the day 5
   values. A later phone request, still on the day 1 session, returns the day 5 values and changes
   nothing. The result is the same if the phone's first request comes after the laptop's.
4. **Nobody else is recorded.** A signed-out visitor, an unlisted or unverified address, and a
   session whose address left the list cause no database query from the check and no new or changed
   record. If that address returns to the list, the friend gets the same `id` as before.
5. **Simultaneous first requests.** Ten requests at once from a friend with no record leave exactly
   one record. All ten succeed and return the same `id`.
6. **Database unavailable.** With a valid session and no database, `/` shows a message in Portuguese
   saying that the game could not be loaded and to try again, and the sign-out button, which works.
   It shows neither the sign-in button nor a technical detail. The check reports a failure
   distinct from "not signed in". The signed-out page still loads as usual.
   This narrows criterion 1 of `google-sign-in`: the greeting now needs the database.

## Edge cases
- **Friends already signed in when this ships**: their next request creates the record. They do not
  need to sign in again.
- **Same name and photo at a new sign-in**: only `signed_in_at` moves forward. Otherwise a session
  older than this sign-in could still overwrite the record.
- **An old and a new session at the same moment**: the values of the newer sign-in remain,
  whichever request finishes last.
- **Google sends no name or photo at the newest sign-in**: the record becomes empty or null too, and
  `/` greets neutrally. Later screens need a fallback for a friend with no name.
- **A photo address that is not `https`**: stored as null; sign-in is not refused.
- **Two friends with the same name**: two records. Only the email tells friends apart.
- **`Ana@Example.com` and `ana@example.com`**: the same record.
- **An address replaced in the list**: a second record for the same person. More than four records
  may therefore exist.
- **The database fails on the first request after sign-in**: the session stays, and the next
  successful request creates the record.
- **The table does not exist yet** (migration not applied): treated as database unavailable.
- **Logs**: a database failure is logged without any email, name, photo address or connection
  string, including those quoted in the database's own error text.
- **Rollback to the previous version**: it ignores the new table and keeps working.

## Open questions / assumptions
For the developer to decide at this Checkpoint:
1. **How current the name and photo are.** Google sends them only at sign-in, so a change made at
   Google appears in the app at the friend's next sign-in, up to 30 days later. Assumption:
   acceptable, since signing out and in updates them at once. Set aside: shorter sessions, or
   keeping Google's tokens to ask again. Both would reopen approved decisions.
2. **Nothing new to see.** Assumption: the photo waits for the draft screens. Set aside: showing it
   on `/` now.
3. **Database tests on the developer's computer.** The architecture defines a disposable Postgres
   for CI only. Assumption: locally the tests use one in Docker; without it, only the tests that
   need Postgres are skipped, visibly, and CI still runs them and blocks the merge. Set aside:
   requiring Docker for every local run. The Neon `dev` branch is not an option.

Assumptions with a proposed default, to confirm by approving this Brief:

4. **Database unavailable**: a message and the sign-out button. Set aside: showing the signed-out
   page, which would wrongly suggest that signing in again helps.
5. **Empty values from Google** replace the stored ones. Set aside: keeping the last known name.

Already settled, not reopened: identification by email, creation by `lib/auth/` on the first
protected request, UUID keys, and no use of Better Auth's own user id.

Differences from `docs/architecture.md`, for Loremaster to update once approved:
- "Later ones refresh a changed name or photo" is not enough. Sessions keep the values of their own
  sign-in, so two open devices would overwrite each other on every request, every 2 seconds
  during a draft. Criterion 3 replaces it.
- `users` gains `signed_in_at`, which that rule needs.
- `getSignedInFriend` also returns the `id`, and can fail when the database is unavailable.
- `lib/auth/` now depends on `lib/db/` (Artificer updates `docs/codemap.md`).

For Artificer:
- Confirm that the installed Better Auth gives the original sign-in time of a stateless session. If
  it does not, stop and report instead of changing criterion 3.
- The `google-sign-in` suites open `/` with no database. They may gain setup for the record, but
  no assertion changes except the one named in criterion 1.
- Tests that write or delete records must refuse to run against a database that is not local.
