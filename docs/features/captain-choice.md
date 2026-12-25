# Captain choice

## Context
After the draft, each friend names one of their own five picks as captain, worth 2 points instead of
1 (`docs/quest-brief.md`, criteria 9 and 10). It opens `/seasons/[year]`, which `season-lists`
extends later. It touches `app/`, `components/draft/`, `components/art/`, `lib/draft/`, `lib/db/`,
`lib/messages/`, `docs/setup-guide.md` and `prisma/` (one migration).

## Scope
**On `/seasons/[year]`**, once the draft of that year has its 20 picks, each of its players can:
1. press "Escolher" beside one of their own five names;
2. read a confirmation with that name, saying that the choice is final;
3. confirm, or go back. Going back, or Escape, saves nothing.

Any stored draft that is over accepts captains, whatever today's date. The page loads once and does
not poll: a captain saved by another friend appears on a reload.

**The way in** is a link on `/seasons/[year]/draft`, between the turn line and the link back. It is
there for whoever sees that page, only with 20 picks, so it also appears by itself when pick 20
arrives. The announcement of pick 20 does not change.

**What the page shows.** The checks run in this sequence, and the first that applies decides:

| Case | What is shown |
| --- | --- |
| Not signed in, or no longer listed | Nothing: sent to `/`, before any query for a draft |
| The friend, the draft or the captains cannot be read | The unavailable view of the other pages |
| `year` is not four plain digits from 2000 to 2100 | "Capitães", and that it is of no draft |
| The year has no draft | "Capitães de 2028", and that it has no draft |
| Fewer than 20 picks | "Capitães de 2027", and that the draft is not over |
| 20 picks, a player with no captain | Heading, own five names to choose from, the four friends |
| 20 picks, a player with a captain | Heading, own captain with no button, the four friends |
| 20 picks, someone who is not a player | Heading, the four friends |

Each has one level 1 heading and "Voltar ao início"; those with a draft also have "Abrir o draft de
2027". A query string is ignored. One's own five names are in turn order.

**The four friends** are listed in draft order, with picture and name, and beside each:

| Who is looking | That friend has a captain | That friend has none |
| --- | --- | --- |
| A player who has not chosen yet | "Já escolheu" | "Ainda não escolheu" |
| A player who has chosen | The captain's name | "Ainda não escolheu" |
| Someone who is not a player | The captain's name | "Ainda não escolheu" |

So nobody chooses knowing another's captain. The server applies the rule: for the first row, no
captain's name, turn number or `id` is in what the page receives. `season-lists` and any later
screen or route that shows captains are bound by this table.

**The record.** `season_players` gains `captain_pick_id`: nullable, empty in all existing rows.
- **Own pick only**, by the database: a foreign key on the pair (`captain_pick_id`, `id`) to the
  pair (`id`, `season_player_id`) of `picks`, which gains a unique index on that pair.
- **Set once**, by the statement that saves: it applies only to that player while the column is
  empty. The app never clears or changes it.
- **After pick 20**, by the server. No pick is ever removed by the app, so a draft that is over
  stays over, and nothing can cross this check.
- **Deletion**: a captain blocks the deletion of its pick: restrict, never set to empty. The undo is
  unaffected, because it already stops at the first pick.
- **The previous version of the app works on the new schema**: the migration only adds a column with
  no default, an index and a key.

**The request** is a server action with `year`, `startedAt` and `number`, the pick's turn. No record
`id` reaches the browser. **The answer** holds only `problem`:

| `problem` | When | Message | Focus |
| --- | --- | --- | --- |
| `null` | Saved, now or by an earlier copy | None | The line of one's own captain |
| `already_chosen` | This friend already has another captain | Yes | The same line |
| `undone` | That draft is gone | Only if the year has a newer one | Level 1 heading |
| `failed` | Refused, or the database failed | Yes | "Escolher" of that name |

All but `failed` arrive with the page as it is now. A message has the role `alert`, sits right below
the level 1 heading for `undone` and right above the names or the captain otherwise, and goes when
an "Escolher" is pressed or on a reload. The server decides in this sequence:
1. Not signed in, or no longer listed: `null`, saving nothing; the friend is sent to `/`.
2. Malformed: any of the three missing, repeated or not text; a value `draft-picks` would refuse; or
   no form at all: `failed`.
3. The year has no draft, or one with another `startedAt`: `undone`.
4. The friend is not one of the draft's four players: `failed`.
5. The draft has fewer than 20 picks: `failed`.
6. Turn `number` is another friend's: `failed`.
7. This friend's captain is already that pick: `null`, saving nothing.
8. This friend has another captain: `already_chosen`.
9. Save. If no row changes, or the database refuses, read again and decide once more from step 3. If
   that would save again, or fails: `failed`.

**Requests that cross.** Postgres settles them by the condition of the save. No lock is needed.

| First to commit | Second | Stored | The second's answer |
| --- | --- | --- | --- |
| Caio's captain, turn 1 | The same again: double tap, retry, other device | Turn 1 | `null` |
| Caio's captain, turn 1 | Caio's captain, turn 8 | Turn 1 | `already_chosen` |
| Caio's captain, turn 1 | A correction of turn 1 | Both | `null`, as in `pick-correction` |
| A correction of turn 1 | Caio's captain, turn 1 | Both | `null` |

**Corrections.** The captain is a pick, not a name. Correcting its spelling still works, before or
after the choice, and the page then shows the new name. A correction that arrives while the
confirmation is open changes nothing there; confirming saves that pick.

**Interface text**, in `lib/messages/`; 2027 and "Pelé" are examples:

| Where | Text |
| --- | --- |
| Tab title | Capitães · subiualombet |
| Link on the draft page; level 1 heading | Capitães de 2027 |
| Heading without a valid year | Capitães |
| No valid year; no draft | The texts of `draft-board` |
| Draft not over | O draft ainda não terminou. Os capitães são escolhidos depois do último nome. |
| Own section, heading | Seu capitão |
| Before choosing | Escolha um dos seus cinco nomes. O capitão vale 2 pontos em vez de 1. |
| Before choosing, next sentence | A escolha é definitiva. |
| Button; its accessible name | Escolher; Escolher Pelé como capitão |
| Confirmation | Confirmar seu capitão? / the name / Depois de confirmar, não dá para trocar. |
| Confirmation buttons | Confirmar capitão / Voltar |
| The four friends, heading | Capitães dos quatro |
| States | Já escolheu / Ainda não escolheu |
| To a player who has not chosen | Os capitães dos outros aparecem depois que você escolher o seu. |
| While another friend has none | Para ver novas escolhas, recarregue a página. |
| `already_chosen` | Você já tinha escolhido seu capitão, e a escolha é definitiva. |
| `undone`, with a newer draft | The text of `draft-picks` |
| `failed` | Não foi possível salvar o capitão. Tente novamente. |

The link, "Escolher", "Confirmar capitão" and one's own captain share one new icon, a crown, named
`captain` in `Icon`. The word or name beside it always says the same, so the icon stays decorative.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-board`: the page's only link is the one back | With 20 picks, also the captains' link |
| `draft-picks`, setup guide: two statements delete a draft with picks | One comes before them |

**Setup guide**, "Repeat a test draft": before `DELETE FROM picks`, an `UPDATE season_players`
empties that year's captains. It has the same conditions: the year, and only a season started by an
`@example.com` address.

## Out of scope
- `season-lists`: all four lists side by side at this address, with captains marked there. This page
  shows only one's own five names, and only until the choice. It keeps the choice when it changes
  the layout.
- `live-home`: `/`, which gets no link to this page, and `hooks/`, which this feature does not use.
- Captains appearing without a reload, and captains in `GET /api/seasons/[year]` or on the board.
- `death-record`: any rule tying a choice to a recorded death. `scoreboard`: the points.
- `notifications`: reminding a friend who has not chosen.
- Changing, clearing or choosing a captain for another friend; a deadline enforced by the app.
- An API route: a server action, as for picks and corrections.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia, so Caio's
turns are 1, 8, 9, 16 and 17. Tests of stored records use the disposable Postgres. "By hand" results
go in `docs/accessibility.md`.

1. **The page and the way in.** Each row of "What the page shows" holds. For 2027, 2028 and `abc`, a
   stranger and a removed friend are sent to `/` with no query for a draft. The draft page has the
   link to `/seasons/2027` with 20 picks and not with 19, and an update that brings pick 20 shows it
   with no reload.
2. **Choose, confirm, final.** With 20 picks, Caio's page has "Escolher" on turns 1, 8, 9, 16 and 17
   only. Pressing it on "Pelé" opens the confirmation with "Pelé" and the sentence that it cannot be
   changed, and nothing is saved. "Voltar" and Escape save nothing. "Confirmar capitão" saves turn 1
   as Caio's captain, with no pick or other player changed. The page then shows "Pelé" as his
   captain with no "Escolher", on every later load too. It also works in 2029 for 2027.
3. **Refusals and crossing requests.** Each of steps 1 to 8 saves nothing and gives its answer,
   including with 19 picks, for Ana's turn, and for a draft since replaced. Tests force the first
   two rows of the crossing table, holding the first transaction open until the second waits on it.
   The other two rows hold in sequence, and the captain is still turn 1 after its name is corrected.
4. **Nobody chooses knowing another's captain.** With Ana's captain saved, Caio's page before his
   choice says "Já escolheu" for Ana and "Ainda não escolheu" for the others, and what the server
   sends does not say which name Ana chose. After his choice it names both captains. Eva, who
   replaced Bia after the draw, sees the captains and no "Escolher".
5. **The record.** The database refuses another friend's pick, and a pick of another year, as
   captain; and the deletion of a pick that is a captain. Existing rows have none after the
   migration. The guide's three statements, run in order, delete a made-up friend's draft with
   captains, and spare one that a real address started, with its captains.
6. **Private and usable.** What the server sends, and every answer, holds no email, record `id` or
   `normalized_name`. Logs are those of "Edge cases". A call that fails, or never reaches the
   server, shows `failed`. A choice on its way is sent once, and the confirmation holds for 10
   seconds, as for a pick. Focus follows the answer table. Automated accessibility tests pass on
   each view, the confirmation and every message. By hand, by keyboard, at 360 px and 1280 px, with
   80-character names without spaces: nothing overlaps or scrolls sideways.

**Existing tests.** The tests closest to the board, its privacy, the icons, the styles and the guide
were read. **No existing assertion changes.** Setup only: `testing/useTestDatabase.ts:14-16` empties
the captains before it deletes the picks. The closest that must hold unedited:
- `components/draft/DraftBoard.test.tsx:184-204`: one link, with no picks; `:130-135`: no button;
- `components/draft/correctionPending.test.tsx:124`: a single link on a board that is not over;
- `components/draft/pickBoard.test.tsx:52-67, 90-100`: the turn line with 20 picks; no violation;
- `app/draftPicks.db.test.ts:68-83`: the turn line and turns with 20 picks, so the link goes outside
  both;
- `components/draft/liveAnnouncements.test.tsx:63`: the announcement of pick 20;
- `lib/db/picks.db.test.ts:79-83`: `findSeasons` gives a pick's three fields and no `id`, so the
  captains are read by a query of their own;
- `lib/db/picks.db.test.ts:236-263` and `lib/db/seasons.db.test.ts:24-28, 219-231`: exactly two
  `DELETE` statements in the guide, so the new one is an `UPDATE`;
- `app/draftBoardAccess.db.test.ts:91-96`: one `findSeasons` and no log per load of the board;
- `app/api/seasons/[year]/route.db.test.ts:89-122`: the route equals the page's board;
- `components/art/iconEntryPoint.test.tsx:139, 187-192`: the name `crown` is refused, so the icon is
  `captain`; `:194-223`: it is used as a literal;
- `components/draft/draftStyles.test.tsx:62-77` and `pickStyles.test.tsx:58-72`: the lists of focus
  rings, so new styles go in a stylesheet of their own, with the same checks.

## Edge cases
- **An answer is lost**: `failed` shows although the captain was saved. Confirming the same name
  again gets `null`; another name gets `already_chosen`, and the page shows the saved one.
- **Two devices of one friend**: the older page still offers "Escolher", and gets `already_chosen`,
  or `null` for the same name.
- **The confirmation closed with the choice on its way** (after 10 seconds): every "Escolher" does
  nothing until the answer. Focus then moves only if it was lost.
- **A newer draft of the year**: possible only after a deletion by hand. The page becomes that
  draft's, most likely "not over", with the message.
- **Another friend signs in on the same browser, in another tab**: the old page gets `failed`.
- **A friend removed from `ALLOWED_EMAILS`** cannot choose, and stays "Ainda não escolheu". Their
  replacement cannot choose for them.
- **Two friends with the same name, or none**: told apart by picture, as on the board.
- **Text such as `<b>x</b>`** in a name is text, in the button's accessible name too.
- **The browser's back button** may show an old page; the server still decides.
- **JavaScript off**: the page can be read; "Escolher" does nothing.
- **Logs**: `captain_saved` (info), with the friend's `id`, the season's `id` and the year;
  `captain_refused` (warning), with the friend's `id` and a reason (`bad_request`, `not_a_player`,
  `not_over`, `not_own_pick`); `captain_failed` (error), with the error code and what is known of
  the friend's `id` and the year. A page that cannot be read logs `draft_read_failed` or
  `friend_record_failed`, as the others do. The other answers log nothing. Never a name, an email,
  the text sent or the turn chosen, which would tell the captain to whoever reads the logs.
- **Rollback to the previous version**: captains stay stored but unseen, and drafts still work.

## Open questions / assumptions
**Already told to the developer, who went ahead**: in this version, captains do not appear live on
other screens.

**For the developer to decide or confirm**; each is written above as Herald's default:
1. **Where the link is.** On the draft page, only once the draft is over. From `/` it takes two
   steps. Not seen by the developer yet. Set aside: a link on `/`, which `live-home` is changing.
2. **Others' captains stay hidden until one's own choice**, but whether they have chosen shows.
   Friends can still tell each other on Discord. Set aside: showing them always, which favors who
   chooses last; or hiding all until the four have chosen, where one absent friend hides them from
   everybody. Quest criterion 11 ("Every friend can see all four lists, with each captain marked")
   then holds only after one's own choice. If confirmed, a note there is proposed.
3. **No deadline.** A friend who waits could choose someone who has just died, for 2 points. The
   friends agree on a date themselves, as for picks (Quest, "Not planned"). Set aside: closing the
   choice on a date, or once a death is recorded, which belongs to `death-record`.
4. **Little on the page**: one's own five names until the choice, then the captains only. Set aside:
   the four lists now, which is `season-lists`.
5. **Someone who is not a player sees the captains.** Set aside: hiding them until all have chosen.
6. **The wording above**, and a crown as the icon.

**Size**: six criteria, one new screen, one new module in `lib/draft/`: one pass.

**Files shared with `live-home`**, expected to merge first. This branch then takes `main` in:

| File | Changed here? |
| --- | --- |
| `.quest-progress.json` | Yes, by the orchestrator only: this feature's entry |
| `docs/codemap.md` | Yes: its date line, one "Features" entry, the planned lines of this page |
| `docs/feature-backlog.md` | Yes: the status of this entry, three lines below `live-home` |
| `lib/messages/messages.ts` | Yes: one new group, right after `correction`, not at the end |
| `app/readDraftState.ts` | No: the page calls `readDraftBoard` as it is |
| `lib/draft/draftState.ts` | No: new types go in this feature's own module |
| `components/art/Icon.tsx` | Yes: one import and one entry |
| `docs/accessibility.md` | Yes: one section at the end. If both add one there, keep both |
| `app/draftActions.ts` | No: the action goes in a new `app/captainActions.ts` |
| `lib/db/seasons.ts`, `lib/db/picks.ts` | No: a new `lib/db/captains.ts` |
| `components/draft/DraftBoard.tsx` | Yes: the link, one line and its import |
| `docs/setup-guide.md` | Yes: one step in "Repeat a test draft" |
| `testing/useTestDatabase.ts` | Yes: one line |
| `prisma/` | Yes: the schema and one migration; `live-home` should need neither |
| `app/page.tsx`, `DraftSection.tsx`, `hooks/`, `lib/contracts/`, `app/api/` | No |

For Artificer:
- `readDraftBoard` gives the players, the names and one's own place; `turnPosition` tells whose
  each name is. Ask for the captains only when the draft is over, for that same `startedAt`.
- The hiding rule and the server's sequence are pure functions in the one new `lib/draft/` module.
- `useConfirmedAction` keeps one button; here there are five. Extend it without changing what the
  start, the undo and the pick do. What draws the message must outlive the list of names.
- In Prisma, a relation from many players to one pick avoids a needless unique rule on the captain.
  If the pair cannot be stated in the schema, write the key by hand in the migration.
- The two value checks for `year` and `startedAt` are private to `app/draftActions.ts`, and a
  `"use server"` file exports only actions. Repeat them now; sharing them can follow both merges.

For Sentinel: 20 picks and a captain are cheaper written straight to the database than by 20 calls.

Owed to `docs/architecture.md` (Loremaster): "API" (a server action, not
`PUT /api/seasons/[year]/captain`; no captains in the `GET`), "Tables" and "Rules of the model" (the
paired key, the deletion policy), "Access and privacy" (who sees a captain), and what the earlier
Briefs list at their ends.
