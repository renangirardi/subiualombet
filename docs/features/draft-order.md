# Draft order

Amended by `draft-undo`: see the table "Statements of `draft-order` this feature amends" in
`docs/features/draft-undo.md`.

## Context
The yearly draft starts with a random order of the four friends (`docs/quest-brief.md`,
criterion 2). This feature draws and saves that order once per year and shows it on `/`. It touches
`prisma/`, `lib/draft/` (new), `lib/db/`, `lib/messages/`, `app/`, `components/draft/` (new),
`components/art/`, `components/auth/`, `testing/` and `docs/setup-guide.md`.

## Scope
**On `/`, signed in**, a draft section sits between the greeting and "Sair". It has up to two parts:
the order of a started draft, and the start of a draft. The next table says which.

**Years.** The *current year* is the calendar year in `America/Sao_Paulo`, by the server's clock at
each request. The *suggested year* is the next one in December, otherwise the current one. The
*other year* is the remaining one of current and next. No other year is shown or started.

| Moment (UTC) | In São Paulo | Suggested | Other |
| --- | --- | --- | --- |
| `2026-12-01T02:59:59Z` | 30 Nov 2026, 23:59:59 | 2026 | 2027 |
| `2026-12-01T03:00:00Z` | 1 Dec 2026, 00:00:00 | 2027 | 2026 |
| `2027-01-01T02:59:59Z` | 31 Dec 2026, 23:59:59 | 2027 | 2026 |
| `2027-01-01T03:00:00Z` | 1 Jan 2027, 00:00:00 | 2027 | 2028 |

| Suggested year | Other year | Order shown | Years that can be started |
| --- | --- | --- | --- |
| Started | Started or not | Suggested year's | None |
| Not started | Started | Other year's | Suggested only |
| Not started | Not started | None | Both, suggested preselected |

**Who is in.** A friend is in when their address is in `ALLOWED_EMAILS` now and has a `users`
record. While a year can be started but someone is missing, the section lists the names of those who
are in, in list order, and how many are missing. No pictures here, and no button.

**Starting.** With all four in, any of them can:
1. pick the year, if two can be started, and press the start button;
2. read a confirmation that names the year and says the order will not be drawn again;
3. confirm, or go back. Nothing is saved before the confirmation.

The server then checks the friend, the year and the four again, draws the order, saves it, and the
starter sees it without reloading. The others see it when they reload `/`.

**The order** is a numbered list, 1 to 4, each with `FriendAvatar` and the name beside it.

**Interface text**, in `lib/messages/`; 2027 and the counts are examples:

| Where | Text |
| --- | --- |
| Heading of the start part | Sorteio da ordem |
| Someone missing | O sorteio pode ser feito quando os quatro amigos tiverem entrado. |
| Label of the names | Já entraram: |
| Count | Falta 1 amigo. / Faltam 2 amigos. / Faltam 3 amigos. |
| All four in | Os quatro amigos já entraram. Qualquer um pode fazer o sorteio. |
| Label of the year choice | Ano do draft |
| Start button, with the chosen year | Sortear a ordem de 2027 |
| Confirmation, first sentence | Sortear a ordem do draft de 2027? |
| Confirmation, second sentence | A ordem vale para os quatro e não será sorteada de novo. |
| Confirmation buttons | Confirmar sorteio / Voltar |
| Start failed | Não foi possível fazer o sorteio. Tente novamente. |
| Heading of the order | Ordem do draft de 2027 |
| A friend whose name is empty | Amigo sem nome |

The start button and "Confirmar sorteio" get one new icon, dice, named `draw` in the `Icon` wrapper.

**The records**, which later features rely on. Every table also has `id` (UUID), `created_at` and
`updated_at`.

| Table and field | Values |
| --- | --- |
| `seasons.year` | Whole number, 2000 to 2100, unique. The app writes only the two years above |
| `seasons.started_by_user_id` | Required; the `users` record of whoever confirmed. Not shown |
| `season_players.season_id`, `user_id` | Required; unique together |
| `season_players.position` | Whole number, 1 to 4; unique within the season |

- A season always has exactly four players: all five rows are saved in one transaction.
- `season_players` has no captain yet: `captain-choice` adds that column.
- Year and position ranges are part of the domain rules in `lib/draft/`, not only of the form.

**Deletion policy**
- The app never deletes a season in this feature, and never changes a year, a player or a position.
- Deleting a season deletes its four `season_players` with it. This serves `draft-undo` and the
  manual step below.
- A `users` record that a season refers to cannot be deleted.
- `draft-picks` must make a pick block the deletion of its season.

**What later features rely on** (`draft-board`, `draft-undo`, `draft-picks`, `live-draft-room`,
`captain-choice`, `season-lists`):
- The order of a year is its `season_players` by `position`, and it never changes. The players are
  those rows, not whoever is in `ALLOWED_EMAILS` today.
- For the screen, each player is `position`, name, photo address and `listPosition`, which is null
  for someone no longer on the list. Never an email or a record `id`.
- `FriendAvatar` accepts a null `listPosition`: initials in `text` on `surface`, the ghost's fill.
- The year rule and the table of what `/` shows are functions of `lib/draft/`, to be reused.

**Setup guide**: "Play the four friends on your computer" gains the steps to repeat a test draft. In
Neon, with the `dev` branch selected and checked, list the seasons, then delete the one of that
year. The command deletes only a season started by a made-up `@example.com` friend, so it spares the
real draft if run on production. The guide warns never to remove that condition.

## Out of scope
- `draft-board`: the draft page, the five rounds, the reversed order, and any mention of them.
- `draft-undo`: undoing a start in the app. Until it is ready, a mistaken start stays.
- `draft-picks`: picks, turns and duplicates, and extending the manual step to drafts with picks.
- `live-draft-room`: seeing the order without a reload.
- `captain-choice`: the captain. `season-lists`: the lists.
- `season-history`: drafts of earlier years. They stay stored, but `/` does not show them.
- Replacing a player after the start, drawing again, or choosing the order by hand.
- Names or nicknames for friends who never signed in; a reset command; showing who started.
- API routes and `lib/contracts/`: no code in the browser reads the state yet.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda, listed in that order. Tests of stored records use the
disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **Who is in.** With no season and records for Ana and Caio only, `/` lists "Ana" and "Caio" in
   that order, shows "Faltam 2 amigos." and has no start button. With one missing it shows "Falta 1
   amigo.". A fifth record, whose address is not listed, is neither named nor counted. When the last
   friend signs in, the next load of `/` offers the start to any of the four.
2. **The right year.** The suggested and other years are those of the first table, for its four
   moments. For each row of the second table, `/` shows that order and offers those years. With only
   an older season stored (2026, on 1 March 2027), `/` shows no order and offers 2027 and 2028.
3. **Confirm, then start.** Pressing the start button saves nothing and shows the confirmation with
   the chosen year. "Voltar" returns to the choice, and nothing is saved. "Confirmar sorteio" saves
   one season of that year, with the starter's `id`, and four players: each friend once, positions 1
   to 4. The starter then sees the order, and all four see the same one, on every later load.
4. **A fair draw.** The drawing function takes its source of random whole numbers as a parameter.
   Over every possible sequence of answers from that source, each of the 24 orders comes out equally
   often. The app passes a cryptographic source (`node:crypto`), never `Math.random`.
5. **One draft per year, whatever arrives.**
   - Two friends confirm the same year at once: one season and four players exist, and both see the
     same order. A test forces each of the two to be the one that loses.
   - A stale page confirms a year already started: nothing changes, no error is shown, and `/` shows
     the current state.
   - The server refuses, saving nothing: someone not signed in; a start while a friend is missing; a
     year that `/` would not offer at that moment; a missing, repeated or malformed year.
   - If saving fails halfway, neither the season nor any player remains.
6. **Private and usable.** What the server sends for `/`, including the data given to browser code,
   holds no email and no record `id`; nor does the answer to a start. The automated accessibility
   tests pass with someone missing, the year choice, the confirmation, the failure message and the
   order. Everything works by keyboard, and focus follows the confirmation as it opens and closes.
   By hand, at 360 px and 1280 px, with a 60-character name: nothing overlaps or scrolls sideways.

**Existing tests.** `/` gains a heading and text. Suites without a database get a stand-in for the
draft state in which **Ana is in and three are missing**, so there is no new button or picture. Only
these assertions may change:

| File and lines | Asserts now | Change allowed | Stays asserted |
| --- | --- | --- | --- |
| `app/page.test.tsx:41` | The only heading has "Ana" | Look for level 1 | The rest of the line |
| `app/page.test.tsx:86-88` | `main`: `A`, greeting, "Sair" | Section before "Sair" | Exact text |

Setup only, no assertion:
- The stand-in: `app/page.test.tsx`, `app/friendAvatar.test.tsx`, `app/googleSignIn.test.ts`,
  `app/googleSignInEdgeCases.test.ts` and `app/testSignInEdgeCases.test.ts`.
- `testing/useTestDatabase.ts:14` deletes seasons before users, which seasons now protect.

Every other assertion holds unedited, including:
- `app/page.test.tsx:58, 70, 77, 85, 89-91`: one button and one photo; two elements by the greeting;
- `app/friendAvatar.test.tsx:44, 48, 57, 82-83`: one substitute, no `img`, no `@`, no `id`;
- `app/friendAvatar.db.test.ts:35-38, 51-52`: one `<span class="..." aria-hidden="true">`, no `@`,
  no `<img`. By its last sign-ins all four are in, so the start part adds no such `span` either;
- `app/friendRecordsEdgeCases.db.test.ts:69-72, 78-81, 90`: bare `<h1>`, `>Sair</button>`, one
  `<img` with a photo and none without, no `<link`, no `@`;
- `app/friendRecordsUnavailable.test.ts:44-58`: one button when the database is down;
- `app/googleSignIn.test.ts:45-47, 64-65` and `app/googleSignInEdgeCases.test.ts:119-120, 145`:
  greeting, "Sair", and no element with the role `alert` while nothing has failed;
- `app/friendRecords.db.test.ts:149-154` and `app/testSignIn.db.test.ts:59-64`: a signed-out visit
  makes no query, so the draft state is read only after the access check;
- `app/testSignIn.db.test.ts:78-79`, `app/testSignInEdgeCases.db.test.ts:87-89` and all of
  `app/testSignInPage.test.tsx`;
- everything in `components/auth/`: `SignedInView` takes the section as an optional slot, and shows
  what it shows today without it;
- `components/art/`, `lib/auth/findListPosition.test.ts:40-55` and `styles/tokens.test.ts`: the four
  fills, the error for an address not on the list, and `text` on `surface`, already measured.

## Edge cases
- **Two friends confirm different years at once**: both seasons may be saved. `/` shows the
  suggested year's order to all four; the other stays stored. If one arrives after the other is
  saved, criterion 5's rule on offered years decides.
- **Two tabs, a double tap, or a retry after a lost answer**: like two friends starting at once.
- **The confirmation left open across midnight on 1 December or 1 January**: the year is checked
  when it arrives. If it is no longer offered, nothing is saved.
- **Refused, with the start still possible**: the choice returns with the failure message. If it is
  no longer possible, the updated section explains why, with no message.
- **1 December, the current year's draft started**: its order stays, and next year's start appears.
- **1 January, next year's draft not started**: the old order leaves `/`; its records stay.
- **A friend replaced in `ALLOWED_EMAILS` after the start**: the order keeps the original four. The
  one who left still appears, with the neutral fill. The new friend sees the order without
  themselves in it, and cannot join that draft.
- **A friend replaced before the start**: the old record does not count; the new address must
  sign in.
- **The list reordered**: the colors change, the draft order does not.
- **A name or photo changed at a later sign-in**: the order shows the new one.
- **An empty name**: "Amigo sem nome" beside the ghost, or beside the photo if there is one.
- **Two friends with the same name**: two entries, told apart by picture and color.
- **Database unavailable, or the new tables missing**: `/` shows the existing unavailable page, also
  when only the draft state cannot be read.
- **The database fails while starting**: the failure message, by the start button. The draft may
  have been saved; a new attempt then shows it instead of drawing again.
- **A start still on its way** (added with the developer's approval at Artificer's fix Checkpoint,
  2026-12-24): nothing else can be started, even if the browser closes the confirmation. When the
  answer arrives, focus goes to the result only if it was lost. After 10 seconds without an answer,
  "Voltar" and Escape work again. If none ever comes, the friend reloads the page.
- **Signed out, or removed from the list, before confirming**: refused; `/` shows the sign-in page.
- **JavaScript off**: the names and the order appear. Starting needs JavaScript.
- **Logs**: a start and a failure are logged with ids and the year, never a name or email.
- **Rollback to the previous version**: it ignores the two new tables and keeps working.

## Open questions / assumptions
**Decided by the developer on 2026-12-24**: the split of the original entry into `draft-order`,
`draft-board` and `draft-undo`, starting with this one. Set aside: keeping it whole, and merging
`draft-board` into `draft-picks`.

**Herald's defaults, confirmed as written by the developer on 2026-12-24**, at this Brief's
Checkpoint:
1. **Year**: from 1 December suggest the next one; only the current and next can be started. Set
   aside: always the current year; nothing preselected; any year.
2. **Mistaken start**: a clear confirmation now, `draft-undo` later. Undoing also means a new random
   order, so it could be used to reroll. Set aside: no undo at all; only the developer, by hand.
3. **Who can start**: any of the four, once all have signed in. Set aside: one fixed friend.
4. **Who is missing**: names of those who are in, and a count. The app knows only the email of
   someone who never signed in. Set aside: a nickname for each friend in the configuration.
5. **The order appears on `/`**, as a numbered list with pictures. Set aside: the draft page now.
6. **One order at a time on `/`, the suggested year's first.** Once it is started, the other year
   cannot be, which narrows default 1. Set aside: showing both orders; allowing both starts.
7. **Repeating a test draft**: steps in the setup guide, by hand in `dev`. Set aside: a reset
   command, which cannot tell `dev` from production.
8. **A replaced friend stays in the started draft.** Set aside: giving the place to the new address.
9. **Neutral picture for someone off the list**, as `friend-avatar` suggested. Set aside: none.
10. **No pictures while waiting**, only names. Set aside: pictures there too, which changes more
    existing tests.
11. **The wording above**, including "draft" and "Amigo sem nome", and dice as the icon.
12. **A server action, not `POST /api/seasons`** as the architecture says. Its protection against
    other sites is the one the sign-in buttons use. Set aside: building the route now, with
    `lib/contracts/`, which makes this feature larger.

For Artificer:
- Put the new action in a file of its own: `app/page.test.tsx:14` and `app/friendAvatar.test.tsx:11`
  replace all of `./authActions`.
- `lib/draft/` stays pure: no database, clock or environment. Callers pass the moment, the records
  and the random source. The page reads the draft state through one function, easy to replace.
- `findListPosition` keeps throwing; the caller decides that someone off the list has null.
- Code in the browser may not import `lib/auth/`, `lib/db/` or `lib/config/` (`npm run lint:deps`).
- `components/auth/authViews.test.tsx` is at its line limit. The stylesheet of `components/draft/`
  gets the same checks: measured pairs, color tokens, defined variables.
- Check Neon's current labels for the manual steps, and that the icon set has dice; if not, propose
  another icon. Update `docs/codemap.md`.

For Sentinel: the shared clock starts at `2026-01-01T00:00:00Z`, still 31 December 2025 in São
Paulo, so it suggests 2026 and the other year is 2025.

Owed to `docs/architecture.md` (Loremaster), not edited here:
- "Tables": `season_players` starts without `captain_pick_id`. "API": default 12.
- "Decisions that may need revisiting": the rows on the mistaken start and the December year.
- Line 144 still says the test sign-in is not built; the backlog marks it `done`.
