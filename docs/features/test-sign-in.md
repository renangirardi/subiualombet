# Test sign-in

## Context
The draft needs four signed-in friends (`docs/quest-brief.md`, criteria 1 to 4), but the developer
has one Google account to test with. This feature lets them enter as made-up friends on their own
computer, so the draft features can be tried alone, without opening a second door to the real game.
It touches `lib/auth/`, `app/page.tsx`, `app/authActions.ts`, `components/auth/`, `lib/messages/`,
CI and `docs/setup-guide.md`. Design: `docs/architecture.md`, "Test sign-in for development", and
ADR 0002.

## Scope
**Local development only** means that `NODE_ENV` is exactly `development`, which is what
`npm run dev` sets. Any other value, or none, counts as published: Vercel production, staged
production, every preview, and `npm run build` followed by `npm start` on the developer's computer.

**A made-up friend** is an address that is in `ALLOWED_EMAILS` **and** ends in `@example.com`, a
domain reserved for examples, where nobody has a mailbox. A real address on the local list is never
offered or accepted here; it enters through Google only.

- In local development, the signed-out `/` gains a section below the Google button: a heading, a
  line saying that it exists only in local development, and one button per made-up friend, in the
  order of the list.
- Choosing one signs that friend in, in the current browser, with no password and no Google.
- The friend then passes through the same check (`getSignedInFriend`), the same list rule and the
  same record writing as a Google sign-in. Later features need no special case for them.
- It needs only `ALLOWED_EMAILS` and the database. The Google and Better Auth variables may be
  missing.
- The sign-out button also ends a test sign-in, with or without those variables.
- One browser holds one friend at a time. Four friends at once need four separate cookie stores,
  such as four browser profiles. Signing out and choosing another also works.
- In a published app, nothing is offered, the action behind the buttons refuses, and the cookie is
  ignored.
- `docs/setup-guide.md` gains: a local `ALLOWED_EMAILS` example with four `@example.com` addresses,
  how to play four friends with browser profiles, and, in "Check sign-in with real Google", putting
  the developer's own address in place of one of the four.
- Interface text is in Brazilian Portuguese, in `lib/messages/`.

**The made-up friend's record** follows the field rules of `docs/features/friend-records.md`:
- `email`: the address on the list.
- `name`: the part before the `@`, with its first letter in upper case. `ana@example.com` is "Ana".
- `image_url`: null.
- `signed_in_at`: the moment the friend was chosen.

**Where it is stored**: in the database of the local `DATABASE_URL`, which is the Neon `dev` branch.
- The records stay there between sessions and restarts. The app never deletes them.
- They do not reach production or previews: a Neon branch does not send its data to others, and
  previews are not created from `dev`.
- The app cannot tell which branch it is using. If `DATABASE_URL` pointed to production by mistake,
  this feature would add up to four `@example.com` records there. It could not change a real
  friend's record. The rule in `docs/architecture.md`, "Environments", remains the protection.

**Visual minimum**: existing design tokens, usable at a 360 px width, by keyboard and with a screen
reader.

## Out of scope
- `google-sign-in`: the Google button, its messages and its session. This feature adds a section
  beside them and changes none of their rules.
- `friend-records`: the `users` table and how it is written. This feature only supplies the values.
- `draft-order`: starting a draft, and the check that all four listed addresses have a record. Also
  clearing a finished test draft from `dev` to try again (see open question 5).
- `live-draft-room`: showing several friends on one screen, or playing turns automatically.
- `visual-identity`: this section is a developer tool and gets no final look.
- A switcher that changes friend without signing out, or tabs of one browser as different friends.
- Test sign-in on previews, for reviewing signed-in pages there.
- Detecting or blocking a local `DATABASE_URL` that points to production.
- Made-up photos, and names chosen in the app.

## Acceptance criteria
Unless stated otherwise, `ALLOWED_EMAILS` holds `ana@example.com`, `bia@example.com`,
`caio@example.com` and `duda@example.com`, and no Google or Better Auth variable is set. Tests of
stored records use a real, disposable Postgres, never Neon.

1. **Offered locally.** With `NODE_ENV` set to `development`, the signed-out `/` shows the Google
   button and, below it, the test section with exactly four buttons, naming Ana, Bia, Caio and Duda
   in that order. The page contains no listed address and has no accessibility violation.
2. **Entering as a made-up friend.** In development, choosing Ana leads to `/` with "Olá, Ana!" and
   the sign-out button. Exactly one record exists, with email `ana@example.com`, name "Ana", no
   photo and the moment of the choice as `signed_in_at`. The check returns that record's `id`.
   Reloading writes nothing. Signing out and choosing Ana again returns the same `id`, and only
   `signed_in_at` moves forward.
3. **Four friends at once.** In development, four separate cookie stores, one per friend, get four
   different `id`s, and each keeps its own friend on later requests. Signing out in one leaves the
   other three signed in. Choosing Bia in the store that was Ana's makes it Bia's.
4. **Refused by the published app.** This holds with the same valid list:
   - with `NODE_ENV` set to `production`, `test` or nothing, `/` shows no test section, the action
     refuses and sets no cookie, and the check returns nothing for a cookie that it accepts in
     development, without querying the database;
   - the app built by `npm run build` and started by `npm start`, asked for `/` with that same
     cookie, answers with the signed-out page: the Google button, no greeting and no test section.
     CI runs this check and a failure blocks the merge.
5. **Only made-up friends on the list.** In development, with `caio@example.com` replaced by
   `real@example.org`, `/` offers Ana, Bia and Duda only. The action refuses `real@example.org`, and
   the check returns nothing for a cookie naming it. Removing Ana's address from the list ends her
   test sign-in on the next request. None of these refusals queries the database.
6. **One identity per browser.** In development with Google configured, choosing a made-up friend
   removes the Google session cookies of that browser, and starting a Google sign-in removes the
   test cookie. After sign-out neither remains, and `/` shows the signed-out state after a reload.

**Existing tests**: no assertion changes. The current suites run with `NODE_ENV` set to `test`,
where nothing is offered.

## Edge cases
- **`ALLOWED_EMAILS` invalid or missing, in development**: the section shows no button and a message
  that names the variable and says it needs four different addresses. Existing test sign-ins end.
- **A valid list with no `@example.com` address**: no button, and a message saying that only
  `@example.com` addresses can be used here.
- **`Ana@Example.com ` in the list**: the same friend as `ana@example.com`, named "Ana".
- **`ana@example.com.br`, `ana@sub.example.com`**: not made-up friends. The domain must match
  exactly.
- **A choice that is missing, unknown or altered**: refused, no cookie set; `/` shows the existing
  general error message. The value received is never shown or logged.
- **Altered, unreadable or incomplete cookie**: treated as signed out, without an error page.
- **A cookie whose sign-in time is in the future**: treated as signed out. Otherwise the record
  would ignore every later sign-in.
- **A cookie written by hand in development**: accepted if well formed. It gives nothing that the
  buttons do not already give to whoever can open the local app.
- **The cookie itself**: HTTP-only, `SameSite=Lax`, and dropped by the browser after 30 days.
- **A cookie left from `npm run dev` when `npm start` runs on the same address**: ignored, as in
  criterion 4.
- **`NODE_ENV=development` given to an app that is already built**: still refused. The decision is
  fixed when the app is built, not read when it starts.
- **A development build**: Next.js refuses to build with `NODE_ENV=development` unless
  `experimental.allowDevelopmentBuild` is on. That option must stay unset, and `NODE_ENV` must not
  be added to the variables on Vercel.
- **Database unavailable, or migrations not applied**: the existing message and a sign-out button
  that works, as for a Google sign-in.
- **The same friend chosen in two browsers**: both work and share one record.
- **Message parameter in the URL of `/`**: works as today; the section appears below the message.
- **Logs**: no email, name or cookie value in any line.

## Open questions / assumptions
Already decided, not reopened: the test sign-in exists only when `NODE_ENV` is `development` and
uses its own cookie, outside Better Auth (ADR 0002).

**The developer has not seen any of the following.** Each is a proposed default, to confirm at this
Brief's Checkpoint:
1. **Only `@example.com` addresses are made-up friends.** The architecture offers all four local
   addresses and trusts them to be invented. Default: check the domain, so a real friend can never
   be impersonated, even locally. Set aside: offering every listed address; or four friends fixed in
   the code, which would not count as the four listed ones when a draft starts.
2. **Checking real Google locally leaves three made-up friends.** The list holds exactly four, so
   the developer's address takes the place of one. A draft is still possible, with the developer
   entering through Google as the fourth. Set aside: a second list only for made-up friends.
3. **Four browser profiles, no switcher.** Default: separate profiles, or sign out and choose again.
   Set aside: a quick switcher, or one friend per tab, which needs an identity outside cookies.
4. **Records go to the Neon `dev` branch and stay there.** Default: accept, with no cleanup. Set
   aside: a local Postgres in Docker for everyday development.
5. **Trying a second draft in the same year.** The design allows one draft per year with no undo, so
   a finished test draft blocks the next one in `dev`. Default: `draft-order` decides how to clear
   it. This feature creates no draft and does not need the answer.
6. **Other devices on the same network.** `npm run dev` can be reached from the home network, so
   anyone there could enter as a made-up friend and see what is in `dev`. Default: accept, and have
   the setup guide warn against exposing it through a public tunnel. Set aside: accepting only
   requests to `localhost`, which would prevent trying it on a phone.
7. **Portuguese text.** Default: "Entrada de teste" as the heading and "Entrar como Ana" on the
   buttons. The variable name `ALLOWED_EMAILS` appears as it is, since only the developer sees it.
8. **Unsigned cookie.** Default: no signature, so that no secret is needed. The protection is that
   published apps ignore it, not that it is hard to forge.

For Artificer:
- Confirm that the installed Next.js fixes `NODE_ENV` in server code at build time, as the edge case
  on built apps requires. If it does not, stop and report instead of dropping that case.
- The check on the built app needs a build, and CI's `test` job runs before `build`. It needs no
  database: a wrongly accepted cookie would show the "unavailable" page, not the signed-out one.
- `getSignedInFriend` returns early, and `endSession` does nothing, when Google is not configured.
  Criteria 2 and 3 need both to handle the test cookie in that case.

Owed to `docs/architecture.md` (Loremaster), not edited here:
- "Test sign-in for development" offers "the four addresses" of the local list; assumption 1 narrows
  this to the `@example.com` ones, and assumption 2 allows a real address beside them.
- "Every built version runs with `NODE_ENV` set to `production`" holds only while
  `experimental.allowDevelopmentBuild` stays unset.
