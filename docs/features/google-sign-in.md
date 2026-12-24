# Google sign-in

## Context
The game is private to four friends (`docs/quest-brief.md`, acceptance criterion 1). This feature
is the door: it lets those four in with their Google accounts and gives every later page and route
one check to rely on. It touches `lib/auth/` (new), `app/api/auth/callback/google/route.ts` (new),
`app/page.tsx`, `lib/config/` and `lib/messages/`. Design: `docs/architecture.md`, "Access and
privacy", and ADR 0002.

## Scope
- `/` replaces the placeholder and has two states:
  - **signed out**: a heading, one Google sign-in button and, when there is one, a message;
  - **signed in**: the friend's name as Google reports it, and a sign-out button.
- Only a Google account whose address is verified and listed in `ALLOWED_EMAILS` gets a session.
- A session lasts 30 days, counted from sign-in. Use does not extend it.
- One server-side check in `lib/auth/` returns the signed-in friend's email, name and photo
  address, or nothing. It verifies the session, the verified flag and the list on every call.
  **Later features rely on this check**: every protected page and route calls it.
- Addresses are compared without regard to case or surrounding spaces.
- A refused person sees a message and can try again with a different Google account.
- Sign-out ends the session in the current browser.
- Google is the only provider, with the scopes `openid email profile`. Its tokens are not kept.
- `docs/setup-guide.md` gains the manual check with real Google described under assumption 5.
- All interface text is in Brazilian Portuguese, in `lib/messages/`.

**Visual minimum**: existing design tokens, usable at a 360 px width, by keyboard and with a screen
reader. No illustrations, animation or custom art.

## Out of scope
- `friend-records`: the `users` table and its rows. This feature stores nothing in the database.
- `test-sign-in`: choosing a made-up friend in local development, and its cookie.
- `draft-order`, `live-draft-room` and `season-lists`: the pages friends will land on later, and
  the routes that read or change game data. Each calls the check that this feature owns.
- `visual-identity`: the final look of both states of `/`. This feature owns their behavior.
- Ending a session on another device, and a screen to manage the list of addresses.
- Google sign-in on preview addresses (`docs/architecture.md`, "Environments").

## Acceptance criteria
Automated tests use a fake Google and `example.com` addresses. "Listed" means present in an
`ALLOWED_EMAILS` that holds exactly four valid, different addresses.

1. **Listed friend enters.** A verified, listed address (`ana@example.com`) completes sign-in and
   `/` shows the signed-in state with the Google name. This holds for a first and a later sign-in.
2. **Everyone else is refused.** An unlisted address, a listed address that Google reports as
   unverified, and any address while `ALLOWED_EMAILS` does not hold exactly four valid, different
   addresses all end with no session cookie. `/` then shows the signed-out state, a refusal
   message and the sign-in button. The page contains no listed address.
3. **Thirty days from sign-in.** A session is accepted 29 days after sign-in and refused once
   30 days (30 x 24 hours) have passed, including when it was used on day 29.
4. **Checked on every request.** With a session that is still valid, removing its address from
   `ALLOWED_EMAILS` makes the next call to the `lib/auth/` check return nothing, and `/` shows the
   signed-out state. The same happens to a session whose verified flag is not true.
5. **Sign-out.** The sign-out button removes the session cookie. `/` then shows the signed-out
   state, also after a reload.
6. **No other way in, nothing extra kept.** Sign-in with a Google ID token sent directly to the
   API is refused and sets no session cookie. `/api/auth/update-user` is refused and changes
   nothing. No cookie holds Google's access, refresh or ID token after sign-in.

## Edge cases
- **Cancelling at Google**: back on `/`, signed out, with a message that sign-in was not finished.
- **Google unavailable, or an invalid or expired callback**: no session; `/` shows a general error
  message and the button. No technical detail is shown.
- **Message parameter in the URL of `/`**: absent or empty shows no message. An unknown or repeated
  value shows the general error message. Its text is never copied into the page, and it never
  changes whether someone is signed in.
- **Signed-in friend opening a URL with a message parameter**: the signed-in state, no message.
- **Session expiring while `/` is open**: the next request shows the signed-out state.
- **Altered or unreadable session cookie**: treated as signed out, without an error page.
- **`Ana@Example.com ` in the list, `ana@example.com` from Google**: the same address.
- **The same address twice in the list**: not four different addresses, so everyone is refused.
- **`ALLOWED_EMAILS` wrong**: the server logs that the list is invalid, without any address. The
  health check and the signed-out page keep working.
- **No Google credentials (previews)**: `/` loads signed out, and trying to sign in shows the
  general error message.
- **Google sends no name**: a neutral greeting takes its place; the email is not shown.
- **Sign-out with an expired session, or pressed twice**: ends signed out, without an error.
- **Logs**: no email, name, token or cookie value in any line.

## Open questions / assumptions
Decided by the developer on 2026-12-24, listed for the record:
- **Split** into `google-sign-in`, `friend-records` and `test-sign-in`.
- **Session duration**: 30 days, counted from sign-in.

Assumptions, to confirm at the Checkpoint of this Brief:
1. **Landing page.** Friends stay on `/` after signing in, until the season pages exist.
2. **Refusal message.** It says that this Google account is not on the game's list and offers
   another account. An invalid `ALLOWED_EMAILS` shows the same message; only the log tells them
   apart.
3. **Sign-out covers the current browser only.** A stateless session cannot be ended remotely. A
   stolen cookie works until its 30 days end, unless the address is removed or
   `BETTER_AUTH_SECRET` is changed, which signs everyone out.
4. **Simple visuals** until `visual-identity`.
5. **Real Google is checked by hand.** The developer signs in locally before merge and in
   production right after promotion, each time with one listed and one unlisted account.
6. **`/update-user` and the ID-token path are disabled.** Artificer recommended both, and
   the developer approved it with this Brief on 2026-12-24.

For Artificer to confirm before relying on it, against the installed Better Auth 1.7.32:
- that a configured 30-day duration is not renewed by use. The scaffold saw no renewal with the
  default 7 days only. If it cannot be guaranteed, stop and report instead of changing criterion 3;
- that the two paths in assumption 6 can be disabled without breaking the redirect sign-in.

Owed to `docs/architecture.md` (Loremaster), not edited here:
- the 30-day duration without renewal, and the two disabled paths;
- `/` as the protected landing page until the season pages exist;
- the `users` row and the test sign-in arriving with `friend-records` and `test-sign-in`.
