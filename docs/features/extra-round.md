# Extra round

## Context
When a whole month passes without points, the friends may add one name each, in a new round of the
same snake draft (`docs/quest-brief.md`, "Scope" and criteria 3, 8 and 9, amended with this Brief).
This is the first of two slices: it keeps, plays and scores rounds beyond the fifth, and
`extra-round-opening` opens them. It touches `lib/draft/`, `lib/db/`, `lib/contracts/`,
`lib/messages/`, `app/`, `components/draft/`, `components/lists/`, `hooks/`, `testing/`,
`docs/setup-guide.md` and `prisma/` (one migration).

"Rule 1" to "rule 8" are the rules the developer approved on 2026-12-31; open question 1 has them.

## Scope
**Nothing already recorded is lost.** The developer asked for this: the real draft of 2027 is
complete in production, with 20 picks.
- The migration only adds, and widens one check. It deletes and rewrites no row.
- While a year has no extra round, every page, answer and action is as today.
- The version of the app that is live before this one works on the migrated database: migrations run
  in the Vercel build, before the promotion (ADR 0003).

**Two meanings of "the draft is over".** Today one test, 20 picks, answers both questions:

| Question | From now on | What depends on it |
| --- | --- | --- |
| Is the initial draft done? | 20 picks or more, for good | `/seasons/[year]`: all of it |
| Is a turn pending? | Fewer picks than turns, and the round is not closed | Picking, live updates |

So during an extra round the lists, scoreboard, deaths and captain's choice stay open (rule 8).

**Turns.** Round `r` has turns `4r - 3` to `4r`. Even rounds run the drawn order backwards. A year
has 5 rounds plus its extra ones, 16 at most: the dry months go from January to November (rule 1),
so there are 11 extra rounds and 64 turns at most. For the order Caio, Ana, Duda, Bia:

| Round | Turns, in order |
| --- | --- |
| 6 | 21 Bia, 22 Duda, 23 Ana, 24 Caio |
| 7 | 25 Caio, 26 Ana, 27 Duda, 28 Bia |

A round waits for who is absent, with no skipping. If the next one opens before it ends, turns
simply go on: the pending round first.

**Picking an extra name** uses today's list, confirmation and refusals. Two answers are new, and
apply only to turns above 20:

| `problem` | When | Message | Focus |
| --- | --- | --- | --- |
| `already_dead` | The name is in "Fora das listas" of that year (rule 7) | A | Pick button |
| `round_closed` | The turn's round exists and is closed | B | Turn line |

- A: Esta pessoa já está em “Fora das listas”. Escolha outro nome.
- B: Esta rodada extra não está mais aberta.
- Names are compared by `normalizePickName`, as everywhere. `already_dead` is decided right after
  `name_taken`, `round_closed` right after the retry of a saved pick, which still gets `null`.
- **Correcting an extra name** works as today: its author, no deadline, also once the round or the
  year is over. A new name that is in "Fora das listas" is refused with `already_dead`: the dialog
  stays, with "Esta pessoa já está em “Fora das listas”. Confira lá antes de corrigir." A change of
  case, accents or spaces only is never refused for this. Names of the first five rounds keep
  today's rule.
- The day of a pick never changes with a correction.

**The date of a death** (rule 7). For an extra name, a date is valid from the day of its pick, that
day included, in `America/Sao_Paulo`. The other rules of `death-record` stay. The dialog says "Esta
pessoa foi escolhida em 05/02/2027. A data não pode ser anterior." and sends nothing; a request made
by hand gets `failed`, with the reason `bad_date`. The date field keeps its limits, since the person
may change while the dialog is open.

**The end of the year** (rule 8). From 00:00 on 1 January of the next year in `America/Sao_Paulo`,
extra rounds are closed: no turn is pending and no pick is accepted. The names already picked stay
and count. The server decides this on each request, and nothing is stored. The first five rounds do
not close, as today.

**The draft page**, `/seasons/[year]/draft`:
- Rounds follow `current-round-first`: the current one, those to come, the finished ones. With no
  turn pending, all are listed from 1 up, with no state label.
- An extra round is headed "Rodada 6", with "Rodada extra" beside it and, if even, "Ordem inversa".
  Turns go on from 21. A turn left without a pick in a closed round shows the friend and no name.
- The link to the lists is there from pick 20 on, below the pick button while a turn is pending.
- Announcements, corrections and live updates work in an extra round as in the others.
- The turn line, and the announcement of the last pick, with no turn pending:

| Case | Text |
| --- | --- |
| No extra round | As today |
| All extra rounds full; the number is 5 plus the extra rounds | See C |
| Closed with a turn left | O ano acabou, e a rodada extra foi encerrada. |

- C: A rodada extra terminou: cada um tem 6 nomes.

**The page `/seasons/[year]`**:
- Each list has the friend's names in turn order, extra ones last, with no mark of their own.
- **Captain** (rule 6): only the first five names are offered, to everyone, at any time. In a year
  with an extra round, the sentence is "Escolha um dos seus cinco primeiros nomes. O capitão vale 2
  pontos em vez de 1." A request for a turn above 20 gets `failed`, and `planCaptain` refuses it
  too.
- **Points**: an extra name with a recorded death is worth 1. A friend's points are the sum over all
  their names, from 0 to 17: 6 as today, and one for each of 11 extra names. Places, ties, sentences
  and the reduced points before one's own choice follow `scoreboard`.
- "Registrar morte" offers extra names too, as soon as they are picked. A name in an extra list is
  "on a list" for "Fora das listas".
- **Hidden captains stay hidden**: "Who sees a captain" of `season-lists` binds all of this.

**`/` does not change**: its texts, its two links and its updates. Undoing the draw stays blocked by
the first pick.

**The record: a table `extra_rounds`**, one row per extra round. It is the data contract of
`extra-round-opening`, which needs no migration of its own:

| Column | Value |
| --- | --- |
| `season_id` | The season; the row goes with it (cascade) |
| `number` | 6 to 16; unique in the season |
| `dry_month` | 1 to 11, the month without points; unique in the season |
| `opened_by_user_id` | Who opened it; that user cannot be deleted (restrict) |
| `id`, `created_at`, `updated_at` | As in every table |

- The database refuses values outside these ranges. Numbers are consecutive from 6, and a round
  exists only once the year has 20 picks: whoever writes the row keeps both.
- **Picks**: the check on `picks.number` accepts 1 to 64 instead of 1 to 20. A new optional
  column, `extra_round_id`, points to the round of a pick above 20 and is empty for the others;
  the database checks this. It refuses to delete a round that has a pick (restrict), so a
  cancellation and a first pick that cross cannot both win.
- **Deletion**: this slice deletes none. `extra-round-opening` may delete only the last round of a
  year, and only without picks. The setup guide's three statements stay as they are.
- This slice reads `number` and never judges `dry_month`: whether a month was dry is up to the other
  slice.

**What the board carries**: for a year with extra rounds, two more facts, how many there are and
whether they are closed. For a year without, neither is sent. A board without them has five rounds.
The answer of `GET /api/seasons/[year]` accepts at most as many names as the board has turns.

**What each request decides about a turn**: 1 to 20, as today. From 21 to 64, after `undone` and the
friend's own checks: if the year has no such round, or, for a correction or a death, no such pick,
`failed` with the reason `bad_request`, which is today's answer. Above 64, malformed. For a choice
of captain, every turn above 20 is malformed.

**Trying it before `extra-round-opening` exists.** Nothing in the app opens a round.
- Tests use a new helper in `testing/` that writes the row to the disposable database.
- By hand, on a computer: the setup guide gains, under "Repeat a test draft", one `INSERT` for the
  `dev` database, for a draft started by an `@example.com` friend only. `extra-round-opening`
  removes it. No statement is ever run by hand in production.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-board`, `current-round-first`: five rounds, 20 turns | Plus the extra ones |
| `draft-picks`, `live-draft-room`: at 20 picks it ends and asking stops | With no turn pending |
| `pick-announcement`: the end is told after pick 20 | After the last pending turn |
| `captain-choice`: one's own five names | The first five |
| `death-record`: dates from 1 January | From the pick's day, for an extra name |
| `scoreboard`: five names, 0 to 6 points | All names, 0 to 17 |

## Out of scope
- `extra-round-opening` (planned): finding the dry month, the first month that counts, the offer and
  its deadline, who opens, the confirmation, cancelling, and announcing a round that opens or is
  cancelled. Rules 1 to 5 are its own. It writes `extra_rounds`; this slice only reads it.
- `notifications`: telling the friends that it is their turn.
- `season-history`, `scoreboard-image`: they get the extra names from the same data.
- Skipping an absent friend, a deadline to pick, or replacing a name already picked.
- An extra name as captain, or worth more or less than 1 point.
- Marking dead people in the pick list, or extra names in the four lists.
- Any change to `/`, `/names`, or the rules of the first five rounds.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Rounds are
created by the test helper. Tests of stored records use the disposable Postgres. "By hand" results
go in `docs/accessibility.md`.

**The example.** Round 6 (dry month 1) has turns 21 to 24, all picked on 5 February 2027. Round 7
(dry month 3) has only turn 25, picked on 3 April. Captains are turns 2 (Ana), 3 (Duda) and 4 (Bia);
Caio has none. Deaths: turn 21 on 5 February, turn 4 on 10 April, turn 24 on 20 April, turn 25 on 31
December. Someone in "Fora das listas" died on 1 May and gives nothing. Today is 31 December 2027:

| Who is looking | Friends in order, with place and points | Sentence |
| --- | --- | --- |
| Ana, Duda, Bia | Bia 1º 3, Caio 2º 2, Ana 3º 0, Duda 3º 0 | Na frente: Bia. |
| Caio, no captain | Caio 1º 2, Bia 1º 2, Ana 3º 0, Duda 3º 0 | See D |

D: Empatados na frente, sem o ponto extra dos capitães: Caio e Bia.

1. **Nothing recorded changes.** A database with every earlier migration has a season with its
   order, 20 picks, captains, deaths and deaths outside the lists. After the new migration, every
   row of every table has the same value in each column it had, `updated_at` included; no row is
   gone or new, and `extra_round_id` is empty in all 20 picks. A pick of another season's turn 1
   written without naming the new column, as the previous version does, is accepted. The migration
   has no `DELETE`, `UPDATE`, `TRUNCATE`, `DROP TABLE` or `DROP COLUMN` statement, and the only
   constraint it drops is the check on `picks.number`, put back wider. With no extra round, the
   existing tests pass, changed only as listed below, and the board sent has no new field.
2. **Order and turns.** With 20 picks and round 6, Bia alone can pick, turn 21; then Duda, Ana and
   Caio. With round 7, Caio picks 25 right after 24. For all 24 orders, round 6 is the reverse of
   round 5 and round 7 equals it, up to round 16. Another friend's turn, a repeated name and two
   picks that cross are refused as in the first rounds. The database refuses turn 65, turn 21
   without its round, round numbers 5 and 17, months 0 and 12, a second round for a month or
   number, and deleting a round with a pick; deleting the season's picks and then the season leaves
   no round.
3. **The draft page.** With 20 picks and round 6, the headings are 6, 1, 2, 3, 4, 5, with "Rodada
   atual", "Rodada extra" and "Ordem inversa" on the first; the link to the lists is there. With the
   example, they are 7, 1, 2, 3, 4, 5, 6. A pick of turn 21 reaches the other open pages with no
   reload, in the announcement, with "Agora é a vez de: Duda." After 24 of 24 picks the text is C,
   there is no state label, and the page stops asking. Bia corrects turn 21 and nobody else can.
   `/` is the same with and without an extra round.
4. **People already dead.** With "Tim Maia" in "Fora das listas", Bia's pick of "TIM MAIA" for turn
   21 gets `already_dead`, stores nothing and keeps her turn; so does correcting turn 21 into it. In
   the example, a death of turn 21 on 4 February is refused, by the page with its sentence and by
   the server with `failed`, and on 5 February it is saved. A pick saved at 23:30 on 5 February in
   São Paulo, already the 6th in UTC, accepts the 5th. Turn 1 still accepts 1 January.
5. **Lists, captain and points.** The example gives exactly its table; Caio's list has 7 names, the
   others 6. During round 6, `/seasons/2027` keeps lists, scoreboard, deaths and captain's choice.
   Caio is offered turns 1, 8, 9, 16 and 17 only; a request for turn 24 gets `failed` and stores no
   captain; a captain chosen before the round does not change. All that the server sends Caio before
   his choice is identical whether Bia's captain is turn 4 (dead) or 5 (alive).
6. **The year ends, and usable.** With the example, at 23:59 on 31 December 2027 in São Paulo Ana
   has the button for turn 26. At 00:00 her request gets `round_closed` and stores nothing, the turn
   line has the text of the table, an open page follows without a reload, and turn 25 keeps its
   point. A draft with 19 picks still accepts turn 20. Nothing sent holds an email, a record `id` or
   a normalized name. Automated accessibility tests pass on both pages with the example. By hand, at
   360 px and 1280 px, with 16 rounds and 80-character names: nothing overlaps or scrolls sideways.

**Existing tests.** Those named here were read, not run. **These assertions change**:

| Test | What changes | What stays asserted |
| --- | --- | --- |
| `lib/draft/turnPosition.test.ts:91` | 21 becomes 65 | No turn outside the draft |
| `lib/draft/planCorrection.test.ts:112-117` | Turn 65, with 65 names | It throws |
| `lib/db/picks.db.test.ts:156-162` | 21 becomes 65 | 0 and the first turn beyond are refused |

By subject, a test missed above may change only if it says that turn 21 can never exist. Setup may
change where a stored season is faked by hand and now needs its extra rounds, none by default.

The closest that hold unedited, and what they ask of the code:
- `app/draftPickRefusals.db.test.ts:140`, `app/captainRefusals.db.test.ts:132`,
  `app/deathRefusals.db.test.ts:70`, `app/pickCorrectionRequests.db.test.ts:86` and
  `app/draftPicks.db.test.ts:110`: turn 21 without a round is `failed`, logged as `bad_request`;
- `lib/draft/turnPosition.test.ts:39-62, 109-158` and `lib/draft/death.test.ts:114-125`: without
  being told of extra rounds, the functions answer for five;
- `lib/draft/scoreboard.test.ts:130-133`: a death of turn 21 gives nothing with 20 picks, so points
  go over the names a friend has, not over every possible turn;
- `lib/contracts/seasonState.test.ts:40` and `hooks/seasonPoller.test.tsx:112`: 21 names are refused
  on a board with no extra round;
- `lib/db/picks.db.test.ts:79-83` and `lib/db/deaths.db.test.ts:118-130`: `findSeasons` and
  `findDeathSeason` keep the exact shape of a pick, so the day of a pick is read apart;
- `app/seasonLists.db.test.ts:219-228`: no `"number":` after the choice, with no extra round;
- `lib/db/captains.db.test.ts:191-200` and `lib/db/picks.db.test.ts:235-241`: the guide's three
  statements, which the new `INSERT` must not match.

## Edge cases
- **An extra name who had already died**, found out after the pick: the name stays and is worth
  nothing, and that death cannot be recorded in either place. Open question 4.
- **An extra name spelled differently from "Fora das listas"** is not recognized, as today. The
  death date still gives no point for a death before the pick.
- **A pick and a record in "Fora das listas" of the same person cross**: both are stored, as with a
  correction today. A friend undoes the record outside the lists.
- **A page open since before the round opened**, with 20 picks: it no longer asks every 2 seconds,
  so it follows only on a reload, or on coming back to its tab. It then goes on asking.
- **A page of the previous version, still open**: it refuses a board with more than 20 names. If it
  shows a notice, it is the one of a lost connection, which says to reload. A reload solves it.
- **`/seasons/[year]` open since before**: it loads once, as today; a reload shows the new names.
- **The year ends with the list or confirmation open**: the list closes; a confirmation sent gets
  `round_closed`. With no pick arriving, nothing is read out.
- **A round opened and never picked in**: from 1 January it shows as closed, with four empty turns.
- **A retry of an extra pick already saved**, also after the year: `null`.
- **A draft of a past year** with extra rounds: shown whole, closed, names still corrected.
- **Rollback to the previous version**: before any extra pick, everything works as today. After one,
  the previous version cannot show that year's lists, though nothing stored is lost. Fix forward.
- **Logs**: the events of today. The two new answers log nothing, and a refused captain never logs
  its turn.

## Open questions / assumptions
1. **Approved by the developer on 2026-12-31**, with the split; the numbers used above:
   1. The month is the calendar month in Brasília time, by the date of death. The first that counts
      is the first whole one after the five rounds. December opens none.
   2. "No points" means no recorded death in that month of anyone on the four lists.
   3. Each dry month allows one round, opened only in the following month.
   4. What was recorded when it opened is what counts; a later record or undo changes nothing.
   5. Any of the four opens it, with a confirmation, and can cancel it before the first pick.
   6. The captain comes from the first five names only.
   7. A name in "Fora das listas" is refused. A death before the day of the pick is not recorded.
   8. During a round the rest stays open. It waits for the absent, and closes with the year.

**Herald's defaults, for the developer to confirm at this Brief's Checkpoint**, most consequential
first:

2. **A death on the very day of the pick counts.** Rule 7 refuses only earlier days, and the app
   keeps no time of death. Set aside: counting from the next day.
3. **Correcting an extra name into someone in "Fora das listas" is refused.** Otherwise a correction
   would get around rule 7. Set aside: accepting it, as for the first five names.
4. **An extra name found to have died before the pick is lost.** Set aside: letting that friend pick
   again, which needs a way to remove a pick.
5. **`/` says nothing of an extra round.** Set aside: a line such as "Rodada extra em andamento".
6. **An open page with no turn pending does not find out by itself that a round opened**, except on
   coming back to its tab. Set aside: asking every 2 seconds all year.
7. **Dead people are refused after the choice, not marked in the pick list.** Set aside: a mark on
   them, like today's "Já escolhido".
8. **Extra names have no mark in the lists.** Set aside: "Rodada 6" beside each.
9. **An extra round is "Rodada 6" plus "Rodada extra"**. Set aside: "Rodada extra 1".
10. **The wording** of the new texts.

**For the developer, before merging: a copy of the production database.** Recommended: create a Neon
branch from the production one, named for example `backup-before-extra-round`. Do it before the
merge, not just before the promotion: the build of `main` already migrates production. It depends on
a free slot among the 10 branches of the free plan, so old `preview/...` branches may have to go
first (setup guide, step 4). Neon's screens were not checked.

**Publishing.** Merged alone, this slice changes nothing the friends can see. Recommended: promote
it together with `extra-round-opening`, before 2027-02-01.

**Size**: six criteria, one table, no new screen or route: one pass. The rules of the dead stay here
because they are decided at the pick.

For Artificer:
- Split `TURN_COUNT` by meaning: the first 20 turns (year page, deaths, captain), the turns of this
  board, and the limit of 64. It is used in `turnPosition.ts`, `captain.ts`, `death.ts`,
  `unlistedDeath.ts` and `liveBoard.ts` of `lib/draft/`, in `lib/contracts/seasonState.ts` and in
  `app/requestValues.ts`; `nextTurn` also in `app/readCaptainView.ts`, `app/readDraftState.ts`,
  `planPick`, `describeChange`, `DraftBoard` and `TurnLine`. `turnPosition(21)` throws today, and
  `overView` calls it for every pick.
- `sameBoard` must compare the two new facts, or a closed round would not show.
- `datesOpen(year + 1, today)` answers whether the year is over. The day of a pick is its
  `created_at` through `todayOfGame`.
- Postgres reports the first failing check by name: name the new check on `picks` after
  `picks_number_range` in the alphabet, so that turn 65 still reports that one.
- New texts go in a file of their own in `lib/messages/`. Update `docs/codemap.md`.

For Sentinel:
- `lib/db/captains.db.test.ts:151-189` already runs migrations in a schema of its own: a model for
  criterion 1. Compare whole rows, read before and after.
- The helper writes rounds and, when asked, extra picks with a given `created_at`.

Owed to `docs/architecture.md` (Loremaster): "Tables" (`extra_rounds`, `picks.extra_round_id`), and
what is computed from the number of picks, which now also needs the extra rounds and the date.
