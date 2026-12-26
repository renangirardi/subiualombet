# Death record

## Context
The game is about who dies during the year, and `docs/quest-brief.md` lets any friend confirm a
death, with a date that counts. It happens on the lists of `season-lists`, for the picks of
`draft-picks`. It touches `app/`, `components/draft/`, `components/lists/`, `components/art/`,
`lib/draft/`, `lib/db/`, `lib/messages/`, `testing/`, `docs/setup-guide.md` and `prisma/` (one
migration).

## Scope
**On `/seasons/[year]`, once its lists are there** (20 picks), any signed-in friend can:
1. press "Registrar morte", right below the heading "As quatro listas" and above the lists;
2. choose the person, among the listed ones with no recorded death, and check the date;
3. press "Registrar", or go back. Going back, or Escape, saves nothing.

The name then has a mark in its list: "Subiu a lomba em 28/07/2027". The mark has a "Desfazer"
button, which erases the record after a confirmation. A wrong date is fixed by undoing and
recording again.

**Who and when**
- Any friend who may open the page, player or not, for any list. The same goes for "Desfazer",
  whoever recorded the death.
- Before or after captains are chosen. A year long past still accepts records.
- Until 1 January of the draft's year, by the clock of `America/Sao_Paulo`, no date is valid yet. A
  sentence takes the place of "Registrar morte". The server decides this when the page loads.
- With all 20 deaths recorded, "Registrar morte" is not there.

**The dialog** holds two native controls and a reminder:
- **The person**: a `select`, with the names grouped by friend, lists in draft order and names in
  turn order. It starts with no one chosen.
- **The date**: an `input` of type `date`, limited to the draft's year and to today. It starts with
  today in `America/Sao_Paulo`, computed when the dialog opens. If today is not in the draft's
  year, it starts empty.

It is the only step before saving: the name and the date are both on it, and a record can be undone.

**Dates.** A date is valid from 1 January to 31 December of the draft's year, and never after today
in `America/Sao_Paulo`. This belongs to the record, not only to the form. So every recorded death
is one that counts by assumption 13 of the Quest Brief, and `scoreboard` can rely on it. The date is
the calendar day the friends agree on, with no time and no time zone. A date before the draw is
accepted.

**The record**, a new table `deaths`: `pick_id`, `died_on` (a date with no time) and
`recorded_by_user_id`, plus `id` and timestamps.
- `pick_id` is unique: one death per pick. A name is in one list of a draft only.
- It keeps no copy of the name. The page shows the pick's name as it is now.
- The database also refuses a `died_on` outside 2000 to 2100. The server checks the draft's year.
- Who recorded it is stored, but not shown.
- **Deletion**: "Desfazer" deletes the row for good, leaving a log line. A death goes with its pick
  (cascade), which only the setup guide's steps delete; the app never deletes a pick. It never
  blocks the undo of a draw, which stops at the first pick. A user who recorded a death cannot be
  deleted (restrict).
- **The previous version of the app works on the new schema**: the migration only adds a table.

**Nothing here tells a captain.** The table "Who sees a captain" of `season-lists` still binds the
page. The dialog, the mark, every answer and every log are the same whether or not that person is
someone's captain. The page also receives the recorded deaths, each as a turn and a date. The turn
is no secret, because the draft page shows it.

**The requests** are two server actions, both with `year`, `startedAt`, `number` (the pick's turn)
and `date` (as `2027-07-28`). In the undo, `date` is the one on screen, so an old page never erases
a newer record. **The answer** holds only `problem`:

| Action | `problem` | When | Dialog | Message | Focus |
| --- | --- | --- | --- | --- | --- |
| Both | `null` | Done, now or by an earlier copy | Closes | `status` | "Registrar morte" |
| Record | `already_recorded` | Recorded with another date | Closes | Yes | "Registrar morte" |
| Undo | `changed` | Recorded with another date | Closes | By the name | Its "Desfazer" |
| Both | `undone` | That draft is gone | Closes | If a newer one exists | Level 1 heading |
| Record | `failed` | Refused, or the database failed | Stays, as filled | Inside | "Registrar" |
| Undo | `failed` | Refused, or the database failed | Closes | By the name | Its "Desfazer" |

- All but `failed` arrive with the page as it is now. If the button that should get the focus is not
  there, the level 1 heading gets it.
- Messages are `alert`, except the one after `null`. "Yes" means right below "Registrar morte".
  "By the name" means right below its mark. `undone` shows right below the level 1 heading.
- A message goes when "Registrar morte" or a "Desfazer" is pressed, or on a reload.

Both are decided in this sequence:
1. Not signed in, or no longer listed: `null`, changing nothing; the friend is sent to `/`.
2. Malformed: any of the four missing, repeated or not text; a `year`, `startedAt` or `number` that
   `captain-choice` would refuse; a `date` that is not a real day written as above; or no form at
   all: `failed`.
3. The year has no draft, or one with another `startedAt`: `undone`.
4. The draft has fewer than 20 picks: `failed`.

| Step | To record | To undo |
| --- | --- | --- |
| 5 | The date is not valid: `failed` | That turn has no death: `null` |
| 6 | That turn has a death on this date: `null` | It has one on another date: `changed` |
| 7 | It has one on another date: `already_recorded` | Delete, only if it still has this date |
| 8 | Save | |

If the save or the deletion changes no row, or the database refuses it, the server reads again and
decides once more from step 3. If that would write again, or fails: `failed`.

**Requests that cross.** Postgres settles them by the unique `pick_id` and by the condition of the
deletion. No lock is needed.

| First to commit | Second | Stored | The second's answer |
| --- | --- | --- | --- |
| Pelé, 28/07 | Pelé, 28/07, by another friend | The first | `null` |
| Pelé, 28/07 | Pelé, 29/07, by another friend | The first | `already_recorded` |
| Undo of Pelé, 28/07 | The same undo, by another friend | None | `null` |
| Pelé undone and recorded as 29/07 | Undo of Pelé, 28/07, from an old page | 29/07 | `changed` |
| Pelé, 28/07 | A correction of that name, or that captain | Both | As without the death |

**Corrections and captains do not change.** A name with a recorded death can still be corrected on
the draft page, and its mark stays with the pick. A person with a recorded death can still be chosen
as captain. Open questions 1 and 2 have the alternatives.

**Interface text**, in `lib/messages/`; names, dates and 2027 are examples:

| Where | Text |
| --- | --- |
| Button; dialog title | Registrar morte; Quem subiu a lomba? |
| Before the year starts | As mortes de 2027 podem ser registradas a partir de 1º de janeiro. |
| Field labels; no one chosen | Nome; Data da morte; Escolha um nome |
| Reminder, first sentence | Confira a notícia antes: tem famoso que ressuscita no dia seguinte. |
| Reminder, second sentence | O registro vale para os quatro, e dá para desfazer. |
| Dialog buttons | Registrar / Voltar |
| No person chosen | Escolha quem subiu a lomba. |
| Date empty or incomplete | Escreva a data completa, com dia, mês e ano. |
| Date outside the draft's year | A data precisa ser de 2027. |
| Date after today | Essa data ainda não chegou. |
| Mark | Subiu a lomba em 28/07/2027 |
| Recorded | Morte registrada: Pelé, 28/07/2027. |
| `already_recorded` | Esta morte já estava registrada com outra data. Confira na lista. |
| `failed`, to record | Não foi possível registrar a morte. Tente novamente. |
| Undo button; its accessible name | Desfazer; Desfazer o registro da morte de Pelé |
| Undo confirmation, title | Desfazer este registro? |
| In it | the name / the mark / O registro será apagado para os quatro. |
| Its buttons | Sim, desfazer / Voltar |
| Undone | Registro desfeito: Pelé. |
| `changed` | Este registro já tinha mudado. Confira a data antes de desfazer. |
| `failed`, to undo | Não foi possível desfazer o registro. Tente novamente. |
| `undone`, with a newer draft | The text of `draft-picks` |
| Below the lists, always | Para ver mortes que os outros registraram, recarregue a página. |

"Registrar morte", "Registrar" and the mark share one new icon, a small ghost, `death` in `Icon`,
like the ghost of the entry page. "Desfazer" uses `undo`. The four problems of the form show in the
dialog, before its buttons, with focus on the field concerned, and nothing is sent.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `season-lists`: the lists carry names only, no turn number | Also each death's turn and date |
| `season-lists`: the only buttons are "Escolher" | Also the ones above |

## Out of scope
- `unlisted-death`: people in no list. It decides whether it uses this table.
- `scoreboard`: points, and any count of deaths. It reads this record and its rule on dates.
- `season-history`: a way in to years `/` no longer shows. Their addresses accept records.
- `notifications`: telling the others. The friends do that themselves, as today.
- `pick-correction`, `captain-choice` (done): their rules do not change.
- Deaths appearing without a reload; marks on the draft page or on `/`.
- Recording during the draft, before pick 20.
- Editing a date in one step, a history of undone records, and showing who recorded a death.
- A cause, a link to the news, a photo, or any automatic check that the person died.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia, and "Pelé" is
Caio's turn 1. Eva replaced Bia after the draw. Unless said, today is 28 July 2027 in São Paulo.
Tests of stored records use the disposable Postgres. "By hand" results go in
`docs/accessibility.md`.

1. **Where and who.** With 20 picks, Caio, Ana and Eva each have "Registrar morte" on
   `/seasons/2027`, before and after choosing a captain; with 19 there is none. On 31 December 2026
   at 23:59 in São Paulo the sentence is there and the button is not; from 00:00 on 1 January 2027
   it is the reverse. With 20 deaths the button is gone.
2. **Record a death.** Ana opens the dialog: no one is chosen, the date is 2027-07-28, and the names
   are in four groups. "Voltar" and Escape send nothing. She chooses "Pelé" and presses "Registrar":
   one row is stored, with turn 1's pick, that date and Ana, and no pick or captain changes. Without
   a manual reload, "Pelé" has its mark, the message says so, and he is no longer offered. Bia sees
   the mark on her next load. After Caio corrects the name to "Pelê", the mark is on "Pelê".
3. **Dates.** For 2027, 1 January and 28 July are saved, and 29 July 2027, 31 December 2026 and 1
   January 2028 are not: the page shows the message of the table and sends nothing, and a request
   made by hand gets `failed`. At 23:30 on 28 July in São Paulo, already the 29th in UTC, the
   dialog starts with the 28th and the 29th is refused. In 2028 the dialog for 2027 starts with no
   date, and 31 December 2027 is saved. The database refuses a second death of one pick.
4. **Undo.** Bia presses "Desfazer" on Ana's record: the confirmation shows "Pelé" and the date, and
   "Voltar" and Escape erase nothing. "Sim, desfazer" deletes that row and no other. The mark goes,
   and "Pelé" can be recorded again, with another date. Deleting a pick by hand deletes its death,
   and the setup guide's three statements still delete a made-up draft that has deaths.
5. **Refusals and crossing requests.** Each case of the sequence changes nothing and gives its
   answer, for both actions, including `2027-02-29`, 19 picks, and a draft since replaced. Tests
   force the first three rows of the crossing table, holding the first transaction open until the
   second waits on it. The last two hold in sequence.
6. **Private and usable.** With Pelé's and Elis's deaths recorded, all that the server sends Caio
   before his choice is identical whether Ana's captain is Elis (turn 2) or turn 18. What the server
   sends, and every answer, holds no email, record `id` or `normalized_name`, nor who recorded a
   death. Logs are those of "Edge cases". A call that never reaches the server shows `failed`. A
   request on its way is sent once, and the dialog holds for 10 seconds, as for a captain. Message
   and focus follow the answer table. Automated accessibility tests pass on the lists with marks,
   both dialogs and every message. By hand, by keyboard, at 360 px and 1280 px, with 80-character
   names without spaces: nothing overlaps or scrolls sideways, the focus ring is visible, and the
   date field's calendar icon can be seen on the dark background.

**Existing tests.** The tests of this page, its lists, styles, icons, captains and setup guide were
read, not run. **No existing assertion changes**, if two things hold: `CaptainRoom` and
`SeasonLists` draw no new control or note unless they are given this feature's actions, and
`overView` takes the deaths as an optional argument, none by default. Setup only:
- `testing/heldRequests.ts:36-38`: it must also clear its trigger from `deaths`;
- `app/captainPageYear.test.tsx:20-28`: it may need a stand-in for the new actions, as for
  `captainAction`. Not verified.

`testing/useTestDatabase.ts` needs nothing: the deaths go with the picks.

The closest that must hold unedited, and what each asks of the code:
- `app/captainPrivacy.db.test.ts:59-80` and `app/seasonLists.db.test.ts:155-176`: the same page
  whichever captain the others chose, and no `"number":2` or `3`;
- `app/seasonLists.db.test.ts:219-228`: no `"number":` at all after the choice, with no deaths;
- `testing/captain.harness.ts:156-170`: it reads the lists up to the first `</section>` and splits
  them at each `<h3`, so the new control has neither. In each `<li>`, the name comes first, then the
  captain's mark, then the death's;
- the same file, `:178`: ids starting with `draft-captain-` belong to the captain's buttons;
- `components/lists/SeasonLists.test.tsx:29-40, 138-149, 165-173` and
  `components/draft/CaptainRoom.test.tsx:86-89, 107, 118, 123-132`: names, marks, buttons, level 2
  headings, and no empty element under the heading;
- `components/draft/captainFlows.test.tsx`, `OwnCaptainSection.test.tsx`: whole files;
- `lib/draft/captain.test.ts:58-60`: the same view for any hidden captain;
- `app/captainPage.db.test.ts:212-239`: a season deleted between two reads still gives the
  unavailable view and one log line, so the deaths are read after that check;
- `lib/db/captains.db.test.ts:192-199` and `lib/db/picks.db.test.ts:236-241`: exactly three
  statements in the guide, two of them `DELETE`. The cascade keeps this true;
- `lib/db/captains.db.test.ts:99-116`: `findCaptainSeason` keeps its shape and gives no `id`;
- `components/lists/listsStyles.test.tsx:111-116`: no outline in that sheet;
- `components/draft/pickStyles.test.tsx:58-79`, `draftStyles.test.tsx:62-77` and
  `captainStyles.test.tsx:58-70`: the lists of focus rings, so the new parts reuse `.input`,
  `.button` and `.secondary`;
- `components/art/iconEntryPoint.test.tsx:194-223`: `death` used as a literal in a `.tsx`.

## Edge cases
- **A celebrity falsely reported dead**: anyone undoes it. Until a reload, other open pages still
  show it.
- **The two dates differ between friends**: the first one saved stays, and the second friend is
  told. They agree and, if needed, undo and record again.
- **A death at the turn of the year, or in another time zone**: the date typed counts. The app does
  not convert anything.
- **Someone picked in December who dies before 1 January**: it cannot be recorded, since it does not
  count.
- **The same person in two lists under different spellings** ("Pelé" and "Edson"): two picks, each
  recorded on its own.
- **The browser's clock is wrong**: the first date shown may be wrong too. The page's own check may
  let a future date go, and the server answers `failed`.
- **A page left open past midnight**: the dialog starts with the new day. A page loaded before 1
  January gets the button on a reload.
- **An answer is lost**: `failed` shows although the death was saved. Sending the same again gets
  `null`.
- **The dialog closed with the request on its way** (after 10 seconds): "Registrar morte" and every
  "Desfazer" do nothing until the answer. A message to record then goes below "Registrar morte", and
  focus moves only if it was lost.
- **A captain's choice still on its way**, and the reverse: the browser sends one request at a time.
  While any of the three is on its way, "Escolher", "Registrar morte" and every "Desfazer" do
  nothing, and look so. Added on 2026-12-26, after the first review, with the developer's approval.
- **The name is corrected while the dialog is open**: the record goes to that pick, and the page
  then shows the new name.
- **An older page** may offer someone already recorded (`null` or `already_recorded`), or show a
  mark already gone (`null`).
- **A friend removed from `ALLOWED_EMAILS`** cannot record or undo. What they recorded stays.
- **The deaths cannot be read**: the unavailable view, as when the captains cannot be.
- **Text such as `<b>x</b>`** in a name is text, in the `select` and accessible names too.
- **JavaScript off**: the marks can be read; the buttons do nothing.
- **Logs**: `death_recorded` and `death_removed` (info), with the friend's `id`, the season's `id`,
  the year, the pick's turn and the date; `death_refused` (warning), with the friend's `id`, the
  action and a reason (`bad_request`, `not_over`, `bad_date`); `death_failed` (error), with the
  action, the error code and what is known of the friend's `id` and the year. A page that cannot
  read the deaths logs `draft_read_failed`, as today. The other answers log nothing. Never a name,
  an email or the text sent.
- **Rollback to the previous version**: the marks go; the records stay and are there again
  afterwards. Drafts and captains still work.

## Open questions / assumptions
**Herald's defaults, all confirmed by the developer on 2026-12-26**, at this Brief's Checkpoint, most
consequential first:
1. **Someone recorded as dead can still be chosen as captain.** Default: yes, as the Quest Brief
   says "from their own five names"; the lists show the death to everyone, and the friends judge.
   So a friend who has not chosen yet can take a sure 2 points. Set aside: refusing that choice. It
   works only if someone records the death first, needs a new answer in `captain-choice` and a rule
   for a friend whose five names are all dead, and amends the Quest Brief.
2. **A name with a recorded death can still be corrected**, and the death keeps no copy of the name.
   Default: yes, so a typo can be fixed at any time. Set aside: closing "Corrigir" while the death
   is recorded, which would stop a marked pick from becoming another person.
3. **Only dates in the draft's year, up to today.** This settles assumption 13 of the Quest Brief.
   Set aside: accepting any past date and leaving the scoreboard to ignore those that do not count.
4. **Any friend can undo any record**, after a confirmation, with no deadline. Set aside: only who
   recorded it, which leaves the mistake there while that friend is away.
5. **A death before the draw is accepted**, if it is in the year: someone who died on 2 January and
   was picked on the 5th would count. Set aside: refusing dates before the draw.
6. **Friends who are not players can record too**, as the Quest Brief says "any of the friends".
   Set aside: players only.
7. **Only once the draft is over**, where the lists are. Set aside: also on the draft page.

**Smaller defaults, confirmed with them:**

8. **One button and a list of names.** Set aside: a button beside each of the 20 names.
9. **One dialog, with no second question.** Set aside: "Confirmar a morte de Pelé?" after it.
10. **Who recorded a death is stored and not shown.** Set aside: "por Ana" beside the mark.
11. **A wrong date is undone and recorded again.** Set aside: a button to change the date.
12. **The tone and wording above**, with the family's own expression for the mark, and a ghost.

**Size**: six criteria, one table, no new screen, one new module in `lib/draft/`: one pass. Undoing
could ship later on its own, but without it a false report would stay until the developer deleted it
by hand in production. Herald recommends keeping both together; the developer may split them.

**Files shared with `name-register`**, built at the same time. Neither needs the other, and they can
merge in either order. The later one takes `main` in and reconciles:

| File | What each changes | The later one |
| --- | --- | --- |
| `prisma/schema.prisma` | Here `Death`, a line in `User` and `Pick`; there a model | Keeps both |
| `prisma/migrations/` | One folder each, on different tables | Keeps both; see below |
| `lib/messages/messages.ts` | Here a group `death`, after `captain`; there its own | Keeps both |
| `components/art/Icon.tsx` | Here `death`; there `names` and `add` | Keeps all, in order |
| `testing/heldRequests.ts` | One line each, to clear a trigger | Keeps both |
| `testing/useTestDatabase.ts` | Only there | Takes it |
| `docs/setup-guide.md` | Here one sentence in "Repeat a test draft"; there a section | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section each | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Each its own entry | Keeps both |

Neither migration is edited once merged. The later one regenerates the Prisma client and runs every
check again. If `name-register` moves `BackLink`, only its import in `CaptainWays.tsx` changes.

For Artificer:
- Read the deaths with a query of their own, in a new `lib/db/deaths.ts`, for the same `startedAt`,
  after the check in `app/readCaptainView.ts`. The actions go in a new `app/deathActions.ts`.
- The rules on dates and the two sequences are pure functions in the one new `lib/draft/` module,
  used by the page and the server, and given the moment. `lib/draft/draftYears.ts` shows how to read
  the São Paulo calendar. Compare and format dates as text: a `Date` made from `2027-07-28` is UTC,
  and shows the 27th in Brazil.
- The names on screen have no turn number: compute it from the place in the order and in the list,
  with `turnPosition`.
- `components/draft/` imports `components/lists/`, and circular imports are refused. So the dialogs
  go in `components/draft/`, and `SeasonLists` receives the control and each "Desfazer" from it.
- `useConfirmedAction` closes on every answer. It serves the undo; to record, the dialog stays open
  on `failed`, as in `useCorrection`. Do not change what the others do.
- The app declares no `color-scheme`, so a native calendar icon may be dark on dark. Set it for this
  field only.
- The element with the role `status` is on the page before its first text, but an empty one must not
  add a gap. The form is `noValidate`, so that the messages are the app's.
- The setup guide says, in step 5, that recorded deaths go with the picks. No new SQL statement.

For Sentinel: `inOrder` and `holdEach` in `testing/heldRequests.ts` hold a request; an
`AFTER INSERT` or `AFTER DELETE` trigger on `deaths` serves the first three rows of the crossing
table.

Owed to `docs/architecture.md` (Loremaster): "Tables" (`deaths`, its cascade), "Room left for later
features" (the table has no season or name, and the pick is not optional), "Access and privacy" (who
may record), and what the earlier Briefs list at their ends.
