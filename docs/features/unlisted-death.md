# Unlisted death

## Context
Some of the year's deaths are of people nobody picked, and the friends want to note those too, for
the fun of it and for no points (`docs/quest-brief.md`, assumption 12). It sits beside the lists of
`season-lists` and reuses the rules of `death-record`, called "there" below. It touches `app/`,
`components/draft/`, `lib/draft/`, `lib/db/`, `lib/messages/`, `testing/`, `docs/setup-guide.md` and
`prisma/` (one migration).

## Scope
**On `/seasons/[year]`, once its lists are there** (20 picks), a new section "Fora das listas" comes
right after "As quatro listas". From top to bottom it has:
1. a sentence saying what it is and that it gives no points;
2. the button "Registrar outra pessoa", which opens a dialog with a name and a date;
3. the message of the last record or undo;
4. the recorded deaths, or a sentence when there are none.

Each death shows the name, the mark of `death-record` with its date, and "Desfazer", which erases
the record after a confirmation. A wrong name or date is fixed by undoing and recording again.

- **Who**: any friend who may open the page, player or not. The same goes for "Desfazer".
- **When**: from 1 January of the draft's year in `America/Sao_Paulo`, with no end. Before that the
  section is not there. The server decides this when the page loads.
- **Dates**: the rules and the date field are those there: in the draft's year, never after today.
- **Order**: latest date first; on the same date, first recorded first.
- **No points**: the scoreboard does not read these records.
- The page loads once, as today. The reload sentence that ends the lists covers this section too.

**The name** is typed, with no suggestions, and follows "The record" in `draft-picks`: cleaned by
`cleanPickName`, 1 to 80 characters, with a letter or number. It is neither looked up nor registered
in `famous_names`. Two names are the same when `normalizePickName` gives the same text: case,
accents and extra spaces do not count.
- **On one of the four lists**: refused (`on_list`), with a message that points to "Registrar
  morte", whether or not that pick's death is recorded.
- **Already in this section**: `null` with the same date, `already_recorded` with another. The first
  spelling stays.
- **A pick later corrected to equal a name here**: the correction works as today. Both stay, and
  nothing is moved or scored. A friend undoes this one and uses "Registrar morte" for the pick.

**The record**, a new table `unlisted_deaths`: `season_id`, `name`, `normalized_name`, `died_on` (a
date with no time) and `recorded_by_user_id`, plus `id` and timestamps.
- `season_id` and `normalized_name` are unique together: one death per person and year.
- The database also refuses a `name` not of 1 to 80 characters and a `died_on` not in 2000 to 2100.
- Who recorded it is stored, but not shown.
- **Deletion**: "Desfazer" deletes the row for good, leaving a log line. The rows go with their
  season (cascade), so the setup guide's three statements stay as they are. A user who recorded one
  cannot be deleted (restrict).
- The migration only adds this table. `deaths` does not change: open question 1.

**The requests** are two server actions, both with `year`, `startedAt`, `name` and `date`. In the
undo, `name` and `date` are those on screen. The answer holds only `problem`, and follows the answer
table there, with these differences:
- "Registrar outra pessoa" takes the place of "Registrar morte", and messages stay in this section;
- `on_list`, only to record: the dialog stays, as filled, with the message inside and focus on the
  name.

Both are decided in this sequence:
1. Not signed in, or no longer listed: `null`, changing nothing; the friend is sent to `/`.
2. Malformed: a value missing, repeated or not text; a `year`, `startedAt` or `date` refused there;
   a `name` that breaks its rules; or no form at all: `failed`.
3. The year has no draft, or one with another `startedAt`: `undone`.
4. The draft has fewer than 20 picks: `failed`.

| Step | To record | To undo |
| --- | --- | --- |
| 5 | The date is not valid: `failed` | No such name here: `null` |
| 6 | The name is on a list: `on_list` | It has another date: `changed` |
| 7 | It is here on this date: `null` | Delete, only if it still has this date |
| 8 | It is here on another date: `already_recorded` | |
| 9 | Save | |

A write that changes no row, or that the database refuses, is decided once more from step 3, as
there. Crossing requests need no lock: the unique pair and the deletion's condition settle them.

**Nothing here tells a captain.** "Who sees a captain" in `season-lists` still binds the page. The
section, `on_list` and every log are the same whether or not a name is someone's captain.

**Interface text**, in `lib/messages/`; names and dates are examples. What is not here (dates,
reminder, buttons, undo, the other messages) uses the texts of `death-record`:

| Where | Text |
| --- | --- |
| Heading | Fora das listas |
| Sentence | Quem subiu a lomba sem estar em nenhuma lista. Não vale pontos. |
| Button | Registrar outra pessoa |
| No deaths | Ninguém por enquanto. |
| Dialog title | Quem mais subiu a lomba? |
| Field labels | Nome; Data da morte |
| Name with no letter or number, or empty; over 80 | The texts of `draft-picks` |
| `on_list` | Este nome está em uma das quatro listas. Confira lá ou use “Registrar morte”. |
| Recorded | Morte registrada: Tim Maia, 28/07/2027. |

The page checks the name and the date before sending, and says what is wrong as there. The icons are
`death` and `undo`; there is no new one.

**Statements this feature amends**: which buttons the page has, in `season-lists`.

## Out of scope
- `death-record`, `scoreboard` (done): deaths of listed people, and every point.
- `name-removal`: the shared list of names. This feature neither reads nor changes it.
- `season-history`: a way in to past years. Their addresses show and accept these records.
- `notifications`: telling the others.
- Moving a record between here and the lists, or warning that a name is now in both.
- Deaths with no draft in that year, or before pick 20.
- Editing a record, showing who recorded it, a cause, a link, a photo, or a limit on how many.
- Suggesting names while typing, or checking that the person exists, is famous or has died.

## Acceptance criteria
The world is that of `death-record`: the order of 2027 is Caio, Ana, Duda, Bia; "Elis" is Ana's turn
2; Eva replaced Bia after the draw; today is 28 July 2027 in São Paulo. "Tim Maia" and "Jô Soares"
are on no list. Tests of stored records use the disposable Postgres. "By hand" results go in
`docs/accessibility.md`.

1. **Where and who.** With 20 picks, Caio, Ana and Eva each have the section after "As quatro
   listas", with the sentence, the button and "Ninguém por enquanto."; with 19 picks nobody has it.
   On 31 December 2026 at 23:59 in São Paulo it is not there; from 00:00 on 1 January 2027 it is.
2. **Record.** Ana opens the dialog: the name is empty and the date is 2027-07-28. "Voltar" and
   Escape send nothing. She types "  Tim   Maia " and presses "Registrar": one row is stored, with
   the name "Tim Maia", that date, the season and Ana. No pick, captain, death or registered name
   changes. The message and the name show without a reload, and Bia sees the name on her next load.
   With "Jô Soares" on 1 March and another name on 28 July after it, the order is Tim Maia, the
   other, Jô Soares. The scoreboard is identical before and after.
3. **Names and dates.** "ÉLIS" gets `on_list` and stores nothing, with and without Elis's death
   recorded. "JO SOARES" after "Jô Soares" gives `null` on the same date and `already_recorded` on
   another, and the row does not change. After Ana's pick is corrected to "Tim Maia", the page shows
   both, points do not change, and this record can still be undone. A name of 80 characters is
   saved. One of 81, "..." and an empty one show their message and send nothing; a request made by
   hand gets `failed`. The dates of criterion 3 there give the same results here. The database
   refuses a second equal name in a season, and accepts it in another year's.
4. **Undo.** Bia presses "Desfazer" on Ana's record: the confirmation shows the name and the date,
   and "Voltar" and Escape erase nothing. "Sim, desfazer" deletes that row and no other, and the
   name can be recorded again. The setup guide's three statements still delete a made-up draft and
   its records here, and spare another year's.
5. **Refusals and crossing requests.** Each case of the sequence changes nothing and gives its
   answer, for both actions. For one name, the first three rows of the crossing table there hold,
   with the first transaction held open until the second waits on it; the fourth holds in sequence.
6. **Private and usable.** With "Tim Maia" recorded, all that the server sends Caio before his
   choice is identical whether Ana's captain is turn 2 or 18. So are the answers and logs of "Elis".
   Nothing sent holds an email, a record `id`, a normalized name or who recorded it. Message and
   focus follow the answer table. While this, a death or a captain's choice is on its way, no other
   button of the three does anything. Automated accessibility tests pass on the section, empty and
   filled, both dialogs and every message. By hand, by keyboard, at 360 px and 1280 px, with an
   80-character name without spaces: nothing overlaps or scrolls sideways, and focus is visible.

**Existing tests.** Those of this page and its data were read, not run. **One assertion changes**:

| File and line | Now | Justified by | What stays asserted |
| --- | --- | --- | --- |
| `app/scoreboard.db.test.ts:60-62` | Eva's level 2 headings: two | Criterion 1 | Same, in order |

It gains "Fora das listas" at the end. Setup only: `testing/heldRequests.ts:35-42` also clears its
trigger from `unlisted_deaths`. `testing/useTestDatabase.ts` stays: the rows go with their seasons.

The closest that must hold unedited, and what each asks of the code:
- `app/captainPageYear.test.tsx:20-28`: its view lacks these deaths, so without them there is no
  section. The same keeps the component tests of deaths, with their single `status`, as they are;
- `app/deathPrivacy.db.test.ts:119-125`: the first `"deaths":[` sent holds turns and dates, so these
  travel under another name;
- `app/seasonLists.db.test.ts:219-228`: no `"number":` after the choice, so these carry none;
- `app/deathRecords.db.test.ts:85-89, 100-106, 128-136`: `id="death-record"` is only the old button,
  and nothing named `death-` is there with 19 picks;
- `testing/captain.harness.ts:156-170`: it reads the lists up to their `</section>`, so this is a
  section of its own, after them;
- `app/deathUnavailable.test.ts:12-16`: it replaces `lib/db/deaths` whole, so the new queries go in
  a file of their own;
- `testing/death.harness.ts:89-95`: it takes every log line with `"death_`, so the new events start
  otherwise;
- `lib/draft/captain.test.ts:50-60`: `overView` gives the same view for any hidden captain;
- `lib/db/deaths.db.test.ts:189-219`, `captains.db.test.ts:43-45` and `picks.db.test.ts:13-14`: the
  guide's three statements. The cascade keeps this true.

## Edge cases
- **A nickname or another spelling** ("Edson" for "Pelé") is not recognized as listed, nor as the
  same person. The friends undo it.
- **A correction and a record of the same name cross**: both are stored, as with a later correction.
- **An answer is lost**: `failed` shows although it was saved. Sending the same again gets `null`.
- **An older page** may show a record already gone: its undo gets `null`.
- **The dialog closed with the request on its way**, or a page open past midnight: as there.
- **These deaths cannot be read**: the unavailable view and `draft_read_failed`, as there.
- **Text such as `<b>x</b>`** in a name is text, in accessible names too.
- **JavaScript off**: the names can be read; the buttons do nothing.
- **Logs**: `unlisted_death_recorded` and `unlisted_death_removed` (info), with the friend's `id`,
  the season's `id`, the year and the date; `unlisted_death_refused` (warning) and
  `unlisted_death_failed` (error), with the fields and reasons there. The other answers, `on_list`
  included, log nothing. Never a name, an email or the text sent.
- **Rollback to the previous version**: the section goes; the records stay and are there again
  afterwards. Nothing else notices the table, and a season can still be deleted.

## Open questions / assumptions
**Herald's defaults, all confirmed by the developer on 2026-12-26**, at this Brief's Checkpoint, most
consequential first:
1. **A table of its own.** Set aside: `deaths` with an optional `pick_id`. Every reader of `deaths`,
   the scoreboard first, would have to leave these rows out, and each row would need a rule for
   being one kind or the other. With its own table, points and the previous version are safe.
2. **A listed name is refused**, pointing to "Registrar morte". Set aside: recording the pick's
   death from here, which would give points from a section that says it gives none.
3. **A pick corrected into a name recorded here changes nothing by itself.** Set aside: moving the
   record to the pick, so that a spelling correction would give a point.
4. **The name is typed and does not go into the shared list.** Set aside: choosing from
   `famous_names`, which rarely has someone nobody thought of, or registering the name there, which
   would offer the dead for next year's draft.
5. **Only in a year whose draft is over, from 1 January**, with the dates of `death-record`. Set
   aside: any date or year, which needs a page that does not depend on a draft.

**Smaller defaults, confirmed with them:**

6. **Any friend can undo any record**, and who recorded it is not shown, as for listed deaths.
7. **No limit on how many.** Set aside: a cap such as 100 a year.
8. **Latest death first.** Set aside: alphabetical order.
9. **A section of its own with its own button.** Set aside: "Outra pessoa" in the dialog of
   "Registrar morte", which would mix records with and without points.
10. **The wording above.**

**Size**: six criteria, one table, no new screen, one new module in `lib/draft/`: one pass. Undoing
stays with recording, as the developer confirmed for `death-record`.

**Files shared with `name-removal`**, built at the same time. Its draft Brief was read on
2026-12-26: the two agree, and neither needs the other. The later to merge takes `main` in,
reconciles and runs every check again:

| File | Here | There | The later one |
| --- | --- | --- | --- |
| `prisma/` | A model and a migration | The comment of `FamousName` | Keeps both |
| `lib/messages/messages.ts` | A group after `death` | `names`, a hint in `pick.list` | Keeps both |
| `docs/setup-guide.md` | "Repeat a test draft" | "Delete one wrong name" | Keeps both |
| `testing/heldRequests.ts` | One line | Nothing | Keeps the line |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section | The same | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Its own entry | The same | Keeps both |

For Artificer:
- Put the queries in `lib/db/unlistedDeaths.ts`, the actions in `app/unlistedDeathActions.ts` and
  the decision in a new `lib/draft/` module that reuses the date rules of `lib/draft/death.ts`.
- Read them in `app/readCaptainView.ts` after `findDeaths`, and add them to the view there, as an
  optional field. `overView` does not change, and the scoreboard never looks at the field.
- `pending` in `useDeaths` must also cover these requests, and the reverse: one state for all.
- `useDeathRecord` stays open only on `failed`; here also on `on_list`. Share parts of
  `RecordDeathDialog`, `DeathUndo` and `ConfirmDeathUndo` without changing what they do today.
- A name may have spaces, so it cannot be an element's `id`.
- The setup guide says, in step 6, that these records go with the season. No new SQL statement.

For Sentinel: `testing/captain.harness.ts:64` stores `normalized_name` in lower case but with
accents, unlike the app. For `on_list`, use a listed name without accents, such as "Elis".

Owed to `docs/architecture.md` (Loremaster): "Tables" (`unlisted_deaths`, its cascade), "Room left
for later features" (its line on one `deaths` table for both no longer holds), "Access and privacy"
(who may record), and what the earlier Briefs list at their ends.
