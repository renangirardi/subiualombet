# Friend records

## Context
The draft needs four known players (`docs/quest-brief.md`, criteria 2 and 4), but sign-in stores
nothing today: a friend exists only in their browser's cookie. This feature gives each friend one
lasting record that orders, picks and captains can point to, and shows them their own photo on `/`.
It touches `prisma/` (first table), `lib/db/`, `lib/auth/`, `components/auth/`, `app/page.tsx` and
`lib/messages/`. Design: `docs/architecture.md`, "Persistence" and "Access and privacy".

## Scope
- The first database table, `users`, with one record per friend, and its migration.
- The access check of `google-sign-in` (`getSignedInFriend`) creates the record on a friend's first
  request that passes, or finds it on later ones. The friend does nothing extra for this.
- The check also returns the record's `id`. Its name and photo address now come from the record, so
  every device of a friend shows the same ones.
- Name and photo follow the friend's **most recent sign-in**. An older session still open on another
  device never brings old values back.
- `/` shows the signed-in friend's own photo, from their record, beside the greeting. With no photo
  to show, the greeting stands alone.
- When the database cannot be reached, a signed-in friend sees a message on `/`, with the sign-out
  button.
- `docs/setup-guide.md`, "Check sign-in with real Google": apply pending migrations first
  (`npx prisma migrate deploy`), because signing in locally now needs the table. Its step 2 also
  checks that the photo appears, since the automated tests never load a real Google photo.
- New interface text is in Brazilian Portuguese, in `lib/messages/`. The photo needs none.

**Visual minimum for the photo**: existing design tokens, and one fixed size whatever the size or
proportions of the file, without distortion.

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
- `live-draft-room` and `season-lists`: photos of the other friends, and photos on any other screen.
- `visual-identity`: the final look of the photo (shape, frame, size) and any drawn substitute for
  a missing one, such as initials or an illustration. This feature owns when a photo appears.
- Nicknames, or editing the name or photo in the app; they come from Google.
- Moving a record to a new address. A new address is a new friend (ADR 0002).
- Copying, resizing or serving photos from the app: only the address is stored.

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
7. **Own photo on `/`.** With `https://example.com/a.png` in Ana's record, `/` shows one image, from
   exactly that address, beside "Olá, Ana!". The image is decorative (`alt=""`): a screen reader
   meets only the greeting, and the page has no accessibility violation. The browser's request for
   it carries no referrer. At a 360 px width, with a name of 60 characters, nothing overlaps or
   scrolls sideways, and the sign-out button stays usable (checked by hand, signed in locally).
8. **No photo to show.** When the record's photo address is null, `/` has no image element. When the
   photo fails to load, the image is removed. In both cases the greeting and the sign-out button
   remain, with no broken-image icon, empty space or message in place of the photo.

## Edge cases
- **Friends already signed in when this ships**: their next request creates the record. They do not
  need to sign in again.
- **Same name and photo at a new sign-in**: only `signed_in_at` moves forward. Otherwise a session
  older than this sign-in could still overwrite the record.
- **An old and a new session at the same moment**: the values of the newer sign-in remain,
  whichever request finishes last.
- **Google sends no name or photo at the newest sign-in**: the record becomes empty or null too, and
  `/` greets neutrally. Later screens need a fallback for a friend with no name.
- **No name and no photo**: `/` shows "Olá!" and the sign-out button only. The email is not shown.
- **A photo but no name**: the photo beside "Olá!", still decorative.
- **A photo that fails before the page's scripts are ready**: removed too, once they are.
- **A photo that no longer exists at Google**: the same as one that fails to load, until the next
  sign-in brings a new address. The record is not changed.
- **A photo on any `https` host**: shown. The app does not assume which host Google uses.
- **Signed out, refused, or database unavailable**: `/` shows no photo and requests none.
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
Decided by the developer on 2026-12-24, at this Brief's Checkpoint (approved with one change, in
decision 2):
1. **How current the name and photo are.** Google sends them only at sign-in, so a change made at
   Google appears in the app at the friend's next sign-in, up to 30 days later. Signing out and in
   updates them at once. Set aside: shorter sessions, or keeping Google's tokens to ask again.
2. **The photo appears on `/` in this feature.** This replaces the proposal to wait for the draft
   screens.
3. **Database tests on the developer's computer** use a disposable Postgres in Docker. Without it,
   only the tests that need Postgres are skipped, visibly, and CI still runs them and blocks the
   merge. Set aside: requiring Docker for every local run. The Neon `dev` branch is not an option.
4. **Database unavailable**: a message and the sign-out button. Set aside: showing the signed-out
   page, which would wrongly suggest that signing in again helps.
5. **Empty values from Google** replace the stored ones. Set aside: keeping the last known name.

New assumptions, which follow from decision 2 and which the developer has not seen yet:

6. **The browser asks Google for the photo directly.** No referrer is sent, but Google still sees
   the friend's IP address and browser. Assumption: acceptable, since the friend has just signed in
   with Google. Set aside: passing photos through Vercel's image optimization, which would hide the
   browser but use up a free-plan quota and need a list of allowed hosts.
7. **No substitute for a missing photo.** The greeting stands alone. Set aside: initials or a
   generic icon, which belong to `visual-identity`.
8. **Decorative, not labelled.** The greeting already names the friend, so a label would only make a
   screen reader say the name twice.
9. **Size of the feature.** Eight criteria pass the Guild's signal of six. Assumption: keep it
   whole, since the photo is a small addition to an existing screen. Set aside: a separate
   feature for the photo.

Already settled, not reopened: identification by email, creation by `lib/auth/` on the first
protected request, UUID keys, and no use of Better Auth's own user id.

Differences from `docs/architecture.md`, owed by Loremaster:
- "Later ones refresh a changed name or photo" is not enough. Sessions keep the values of their own
  sign-in, so two open devices would overwrite each other on every request, every 2 seconds
  during a draft. Criterion 3 replaces it.
- `users` gains `signed_in_at`, which that rule needs.
- `getSignedInFriend` also returns the `id`, and can fail when the database is unavailable.
- `lib/auth/` now depends on `lib/db/` (Artificer updates `docs/codemap.md`).
- "Access and privacy" gains the photo rule: requested directly from its host, with no referrer.

For Artificer:
- Confirm that the installed Better Auth gives the original sign-in time of a stateless session. If
  it does not, stop and report instead of changing criterion 3.
- The `google-sign-in` suites open `/` with no database. They may gain setup for the record, but
  no assertion changes except the one named in criterion 1.
- The project sets no content security policy and no image hosts (`next.config.ts`), so nothing
  blocks the photo today. Do not send it through Next.js image optimization (assumption 6).
- Tests that write or delete records must refuse to run against a database that is not local.
