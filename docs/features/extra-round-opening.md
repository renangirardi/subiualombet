# Extra round opening

## Context
When a whole month passes without points, any of the four friends may open an extra round
(`docs/quest-brief.md`, "Scope", "Extra rounds"). This is the second of two slices: `extra-round`
plays the rounds stored in `extra_rounds`, and this one writes them. It touches `lib/draft/`,
`lib/db/`, `lib/messages/`, `app/`, `components/draft/`, `testing/` and `docs/setup-guide.md`.

"Rule 1" to "rule 8" are the rules the developer approved on 2026-12-31, listed in
`docs/features/extra-round.md`, open question 1. This Brief applies them and does not change them.

## Scope
**No migration.** The table `extra_rounds` has all that is needed. Opening adds one row to it and
cancelling deletes that row: no other table is written, so the draw, the 20 picks, the captains and
the deaths of 2027 stay as recorded.

**Which month can open a round** (rules 1 and 3). Only the month before the current one, both in
`America/Sao_Paulo`, and only when all of this holds:
- it is a month of the draft's year, from January to November;
- it is later than the month in which pick 20 was saved (its `created_at`; a correction does not
  move it). A pick 20 saved in an earlier year makes January count;
- it has no round yet;
- it had no points.

So January's round can be opened from 1 February 00:00 until the last moment of 28 February, and
November's only in December. Nothing runs at midnight: the server decides on each request.

**No points** (rule 2): no stored death, of a name on any of the four lists, has its date in that
month. Extra names count; "Fora das listas" does not. Who recorded it, and when, does not matter.

**A new dry month while a round is unfinished** gives its own round all the same. Turns then follow
as `extra-round` says: the pending round first. Open question 2.

**Where: the page `/seasons/[year]`**, in a section "Rodada extra" between "Seu capitão" and
"Placar". The draft page and `/` offer nothing. The section exists only for the four players of that
draft, and only with something in it: the offer, the last round while it has no pick, or both.

| Part | When | Text | Button |
| --- | --- | --- | --- |
| Offer | The month can open a round | A | Abrir a rodada 6 |
| Open round | The last extra round has no pick, in a year not over | B | Cancelar a rodada 6 |

- A: Nenhum ponto registrado em janeiro. Vocês podem abrir a rodada 6 até 28/02/2027, e cada um
  escolhe mais um nome.
- B: Ana abriu a rodada 6, porque janeiro não teve pontos. Ninguém escolheu ainda.
- B comes with a link to the draft page, "Ir para a rodada 6". The number, month, date and friend
  are the real ones; a friend with no name is "Amigo sem nome".
- With no right to a round (the month had points, the time is over, its round exists, the draft is
  too recent, or the draft is not complete), the page says nothing about it.

**The confirmations**, in the dialog the app already uses. "Voltar" changes nothing.

| | Opening | Cancelling |
| --- | --- | --- |
| Question | Abrir a rodada 6? | Cancelar a rodada 6? |
| First text | C | A rodada será cancelada para os quatro. |
| Second text | D | E, or F when the month can no longer open one |
| Button | Sim, abrir | Sim, cancelar |

- C: Antes, confira se todas as mortes de janeiro já foram registradas. Depois de aberta, um
  registro atrasado vale ponto, mas não desfaz a rodada.
- D: Cada um dos quatro escolhe mais um nome. Dá para cancelar até a primeira escolha.
- E: Dá para abrir de novo até 28/02/2027, se janeiro continuar sem pontos.
- F: O prazo de janeiro já acabou, então esta rodada não poderá ser aberta de novo.

**Opening.** The request names the draft (`year` and `startedAt`) and the month the friend saw. The
server numbers the round: 6, or one more than the last. Answers, in this order:

| `problem` | When | Message |
| --- | --- | --- |
| `undone` | The draft is another one, or gone | The one the page has today |
| `failed` | Not a player; fewer than 20 picks; a month that is not over, or too early | See G |
| `null` | The month has its round, whoever opened it | None: the page shows the round |
| `expired` | The month is not the previous one any more | O prazo de janeiro já acabou. |
| `had_points` | The month has a recorded death | See H |
| `null` | The round was opened | None: the page shows the round |

- G: Não foi possível abrir a rodada. Tente novamente.
- H: Uma morte de janeiro foi registrada, então o mês teve pontos.

**Cancelling.** Only the year's last extra round, without picks, and until the year ends. The
request names the draft, the round's number and the moment it was opened (`openedAt`, its
`created_at`), so that an old page never cancels a newer round. Answers, in this order:

| `problem` | When | Message |
| --- | --- | --- |
| `undone` | As above | As above |
| `failed` | Not a player | Não foi possível cancelar a rodada. Tente novamente. |
| `null` | No round has that number: it was already cancelled | See below |
| `changed` | That number was opened at another moment | See I |
| `has_picks` | It has a pick | A rodada já tem uma escolha e não pode mais ser cancelada. |
| `changed` | It is not the last one | See I |
| `round_closed` | The year is over | Esta rodada extra não está mais aberta. |
| `null` | It was cancelled | See below |

- I: As rodadas extras mudaram. Confira abaixo antes de cancelar.
- After a `null`, the page says "Rodada 6 cancelada.".

A malformed request gets `failed`. A month or number outside the ranges of `extra_rounds` is
malformed. Signed-out requests are answered as the page's other actions answer them.

**Reopening** after a cancellation is a new opening, judged again: while the month is still the
previous one, and if it still has no points. The round gets the same number.

**One at a time.** Opening and cancelling run in a transaction that first locks the season's row,
then reads the time, the rounds, the picks and the deaths, and only then writes. Numbers therefore
stay consecutive from 6.

**Once opened, it stays** (rule 4). No later record or undo of a death opens, closes or changes a
round. A death is recorded and undone as today, with no lock.

**How the others learn of it.** The app sends no notice; the friends tell each other.
- `/seasons/[year]` loads once, as today: a reload shows the change.
- A draft page with no turn pending finds out on coming back to its tab, or on a reload.
- A draft page that is asking, because a turn is pending, follows by itself within 5 seconds. Its
  hidden status reads out "A rodada 7 foi aberta." or "A rodada 6 foi cancelada.", and then the turn
  line. Nothing opens over the page.

**A friend picking when the round is cancelled.**
- The open list closes, with "Esta rodada extra não está mais aberta." and focus on the turn line.
- An open confirmation stays, as with any update. Sending it stores nothing and gives the same
  message and focus.
- For this, a pick of a missing extra round by the turn's owner, in a year with 20 picks, now gets
  `round_closed` instead of `failed`, and logs nothing. Every other request about a missing round is
  answered as today.

**Hidden captains stay hidden.** The offer, the answers and the logs read no captain and never vary
with one. Points here are deaths on the lists, which every friend already sees.

**Logs**: `extra_round_opened` and `extra_round_cancelled` (info: user, season, year, number,
month); `extra_round_refused` (warn: user, action, reason) for a `failed`; `extra_round_failed` for
an error.

**Trying it by hand.** The `INSERT` of "Try an extra round" leaves the setup guide. In its place, on
a computer, with the `dev` database and made-up friends only:
1. Complete a test draft of this year.
2. Set the computer's date to the first day of the month after next: in January, 1 March. The whole
   month in between is dry.
3. Restart `npm run dev`, sign in again and open the year's page.
4. Put the date back at the end.

It works from January to October. The guide says it was not checked that the connection to Neon
accepts a changed date: its certificate may be refused. No statement is run, in any database.

## Out of scope
- `extra-round` (done): playing, showing, closing and scoring a round. Its table does not change.
- `notifications`: telling friends that a month was dry, a round was opened or it is their turn.
- `season-history`: who opened or cancelled past rounds. A cancellation is kept only in the logs.
- Opening by itself, a vote, or asking all four to agree.
- Opening an expired month, several months at once, or a second round for one month.
- Cancelling a round with a pick, or removing a pick.
- Undoing a round because of a late record.
- Any change to `/`, `/names`, or the rules of the first five rounds.
- The year page following changes by itself.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia, with 20
picks. Unless said otherwise, pick 20 was saved on 31 December 2026, there are no deaths and no
extra rounds, and today is 10 February 2027. Times are São Paulo's. Tests of stored records use the
disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **The month.** The year page offers exactly this, and a request for the same month made at that
   moment agrees:

   | Pick 20 | Now | Offer |
   | --- | --- | --- |
   | 31/12/2026 20:00 | 31/01/2027 23:59:59.999 | None |
   | 31/12/2026 20:00 | 01/02/2027 00:00 | January, round 6, until 28/02/2027 |
   | 31/12/2026 20:00 | 28/02/2027 23:59:59.999 | January, round 6, until 28/02/2027 |
   | 31/12/2026 20:00 | 01/03/2027 00:00 | February, round 6, until 31/03/2027 |
   | 15/01/2027 12:00 | 01/02/2027 00:00 | None |
   | 31/01/2027 23:59:59.999 | 01/03/2027 00:00 | February, round 6, until 31/03/2027 |
   | 01/02/2027 00:00 | 01/03/2027 00:00 | None |
   | 01/02/2027 00:00 | 01/04/2027 00:00 | March, round 6, until 30/04/2027 |
   | 31/12/2026 20:00 | 01/12/2027 00:00 | November, round 6, until 31/12/2027 |
   | 31/12/2026 20:00 | 01/01/2028 00:00 | None |

   A page loaded in February whose confirmation is sent on 1 March at 00:00 gets `expired`, and
   opens neither January's round nor February's.
2. **No points.** A death of turn 4 dated 31 January takes January's offer away, and undoing it
   brings the offer back. Deaths dated 1 February, or 15 January in "Fora das listas", do not. With
   round 6 (dry month 1) picked on 5 February, a death of turn 21 on 30 April leaves 10 May with no
   offer; without it, April's round 7 is offered. With round 6 at turn 22, 1 March offers February's
   round 7, and after it opens Duda still has turn 22. Eva, signed in but not a player, sees no
   section, and her requests get `failed`. With no right and no round without picks, all that the
   server sends for the three pages is as before this feature.
3. **Opening.** Ana reads A, presses the button, reads C and D, and "Voltar" stores nothing.
   Confirmed, there is one row: number 6, month 1, opened by Ana. Every row of every other table is
   the same as before, `updated_at` included. Caio, on loading the page, reads B with "Ana" and can
   cancel; Bia has turn 21. The same request again, or Duda's, answers `null` and adds nothing. A
   death of turn 4 dated 31 January recorded before the confirmation is sent gives `had_points` and
   no row. The same death recorded after the opening is saved and worth its points, and round 6 and
   Bia's turn stay. A year with 19 picks and months 0, 2, 12 and 13 get `failed`.
4. **Cancelling.** Caio cancels Ana's round 6 with texts E and the message, and no row is left; the
   other tables are the same. On 10 February the offer is back, and opening it again gives number 6.
   On 1 March the confirmation has text F, and after it January is not offered. A repeated
   cancellation gets `null`; sent after the round was opened again, `changed`, and the new round
   stays. With turn 21 picked, the page has no cancel button and a request gets `has_picks`. With
   rounds 6 and 7 without picks, only 7 has the button, a request for 6 gets `changed`, and once 7
   is cancelled 6 can be. On 1 January 2028 a request gets `round_closed` and deletes nothing.
5. **Requests that cross.** In each order that the database can give:

   | Crossing | Allowed results, and no other |
   | --- | --- |
   | Two openings for January | One round 6; both get `null` |
   | Cancelling 6 and opening February's | 6 goes, then February's is 6; or 6 and 7, `changed` |
   | Opening and recording a January death | `had_points`, no round; or the round and the death |
   | Opening and undoing the only January death | The round; or `had_points`. The death is gone |
   | Cancelling and the first pick | Round and pick, `has_picks`; or neither, `round_closed` |
   | Two cancellations | No round; both get `null` |

   There is never a number 7 without a 6, nor a pick without its round.
6. **Other pages, private and usable.** On a draft page that is asking, the cancellation of round 6
   arrives without a reload, closes Bia's open list as described, and is read out; an open
   confirmation gets the same message once sent. A page with no turn pending shows an opened round
   on coming back to its tab. All that the server sends Caio before his choice, offer included, is
   identical whether Bia's captain is turn 4 or 5, and nothing sent holds an email, a record `id` or
   a normalized name. After each answer the focus is on the button used or, if it is gone, on the
   section's heading or else the page's. Automated accessibility tests pass on the year page with
   the offer, the open round and each dialog. By hand, at 360 px and 1280 px, with both parts and
   80-character names: nothing overlaps or scrolls sideways.

**Existing tests.** Those named here were read, not run. **These assertions change**, all for the
pick of a missing round by the turn's owner:

| Test | What changes | What stays asserted |
| --- | --- | --- |
| `app/extraRoundTurns.db.test.ts:104-111` | `round_closed`, with no log line | 20 picks stored |
| `app/extraRoundTurns.db.test.ts:135-145` | `round_closed` | No extra pick stored |
| `lib/draft/planPick.test.ts:97-102` | `round_closed` in both rows | Neither is saved |

These hold unedited, and say what to ask of the code:
- `app/draftPickRefusals.db.test.ts:140` (one pick only) and `app/draftPicks.db.test.ts:110` (Caio
  asks for Bia's turn): still `failed`;
- `lib/draft/listClosing.test.ts`: without being told of extra rounds, the list closes as today;
- `app/seasonLists.db.test.ts:219-228`, `app/scoreboard.db.test.ts:57-63`: picks there are saved in
  the month of the visit, so there is no offer;
- `app/extraRoundLists.db.test.ts:90-100`: round 6 without picks, now with the new section;
- `app/extraRoundPage.db.test.ts:67-83`: the board of a year without extra rounds has no new field;
- the tests that read the setup guide: its three statements stay as they are.

Setup may change where a test replaces what the year page reads from the database.

## Edge cases
- **A page open since before the month turned**: it shows no offer until a reload, and an old offer
  gets `expired`.
- **A page open since before others opened or cancelled**: its button gives an answer of the tables,
  and the page that comes with it is up to date.
- **The offer's number has changed by the time it is sent** (round 6 cancelled meanwhile): the round
  opens with the right number, and the page shows it.
- **The month turns, or the year ends, while a request waits for the lock**: the time read after the
  lock decides.
- **A copy of an opening that arrives after the cancellation** opens the round again: nothing tells
  it from a new one. Anyone can cancel it.
- **Two unfinished rounds**: both can wait, and the page shows the last one only.
- **A cancellation leaves one turn or none pending**: the draft page goes back to the text of a year
  with one round fewer, such as "O draft terminou: cada um tem seus cinco nomes."
- **Another action of the page on its way** (captain, death, opening, cancelling): the other buttons
  do nothing until it ends, as today.
- **The opener is no longer on the list of allowed addresses**: the name stays.
- **A friend without a captain** can open and cancel like the others.
- **A draft of a past year**: no offer and no cancelling.
- **The database cannot be read**: the page's view of today. During an action: `failed`, and nothing
  half done.

## Open questions / assumptions
1. **The eight rules were approved on 2026-12-31** and are not reopened here.

**Herald's defaults, for the developer to confirm at this Brief's Checkpoint**, most consequential
first:

2. **A new dry month opens its round even while the previous one is unfinished.** Otherwise one
   absent friend could make the four lose a right that expires. `extra-round` already plays it: the
   pending round first. Set aside: waiting for the previous round to end.
3. **Cancelling does not use up the month.** It can be opened again while it is still the previous
   month and has no points. Set aside: one opening only.
4. **After its month has expired, a round without picks can still be cancelled, for good.** The
   confirmation says so. Set aside: refusing, or allowing it to be opened again.
5. **Only the last round can be cancelled, and not after the year ends.** Set aside: any round
   without picks, which would leave a gap in the numbers.
6. **The offer is only on `/seasons/[year]`**, beside the deaths and points that decide it. Set
   aside: also on the draft page, or a line on `/`.
7. **Nobody is told by the app that a round was opened or cancelled**, beyond pages that follow by
   themselves. Set aside: asking every 2 seconds all year, or waiting for `notifications`.
8. **With no right to a round, the page says nothing.** Set aside: a line with the reason, such as
   "Janeiro teve pontos."
9. **The page says who opened the round, and not who cancelled one.** Set aside: naming nobody, or
   keeping cancellations, which needs a migration.
10. **Trying it by hand means changing the computer's date**, which may not work with Neon. Set
    aside: a development-only setting for the app's day, which is more code and must never work in
    production; or a statement that makes the picks older, which cannot help before 1 February.
11. **The wording** of the new texts, and "Rodada extra" as the section's title.

**Publishing.** No migration runs. Recommended: promote it together with `extra-round`, before
2027-02-01, the first day a round can be opened.

**Size**: six criteria, one new module of rules, no new page or route: one pass. Cancelling stays
here because without it a mistaken opening could not be undone.

For Artificer:
- Share the judgment of the month between the page and the request, as `death.ts` does, with the
  moment given. `todayOfGame` and `GAME_TIME_ZONE` exist.
- `savePick` inserts a row that refers to the season and the round, so a cancellation under
  `FOR UPDATE` on the season waits for it, and the other way round. A pick refused by the database
  is already decided again from what is stored.
- `describeChange` tells only of picks today. `ShownTurn` needs the number of turns, optional.
- Revalidate both pages of the year after any answer but `failed`.
- New texts go in `lib/messages/extraRoundMessages.ts`. Update `docs/codemap.md`.

For Sentinel:
- `inOrder` and `holdEach` of `testing/heldRequests.ts` force the crossings; `releaseHolds` needs
  the trigger on `extra_rounds`.
- `addPicks` saves pick 20 at the test's moment: set the time of criterion 1's table before it, and
  sign in again after moving the time by more than 30 days.
- `openExtraRound` of `testing/extraRound.harness.ts` stays, for rounds already open. Its comment
  that nothing in the app opens a round goes, as does that of the codemap.

Owed to `docs/architecture.md` (Loremaster): the lock on the season's row, and who writes
`extra_rounds`.
