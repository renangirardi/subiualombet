# Scoreboard

## Context
The recorded deaths turn the lists into a game: 1 point for a correct pick, 2 for a correct captain,
and friends tied for first all win (`docs/quest-brief.md`, "Game rules"). It adds up what
`captain-choice` and `death-record` store. It touches `app/`, `components/draft/`,
`components/lists/`, `lib/draft/` and `lib/messages/`. No migration, new query or address.

## Scope
**On `/seasons/[year]`, once its lists are there** (20 picks), whoever may open the page sees a
section "Placar", between "Seu capitão" and "As quatro listas". For someone who is not a player it
comes first. From top to bottom it has:
1. one sentence on the rules;
2. one sentence on who is ahead or who won;
3. the four friends, each with picture, name, place and points.

**Points.** A friend's points are the sum over their own five names: a name with a recorded death is
worth 2 if it is the captain, as far as whoever is looking may see it, and 1 otherwise. A name with
no recorded death is worth 0. So points are whole numbers from 0 to 6.
- **Which deaths**: every one recorded for that draft. `death-record` accepts only dates from 1
  January to 31 December of its year, both included, so there is no date to check here. A death in
  another year's draft, or of someone in no list, gives nothing.
- **A captain counts 2 whenever chosen**, also after that person's death.
- **A friend with no captain** has 1 point for each death in their list.
- Nothing is stored. Each time the page arrives, the points follow the lists it shows.

**What each friend sees.** The table "Who sees a captain" of `captain-choice` and `season-lists`
binds the points too:

| Who is looking | Another friend's captain who has died | The rules sentence |
| --- | --- | --- |
| A player who has not chosen yet | Counts 1, like any name | Says captains count 1 for now |
| A player who has chosen | Counts 2 | Says a captain is worth 2 |
| Someone who is not a player | Counts 2 | Says a captain is worth 2 |

For the first row, points, order, places, ties and sentences all come from the reduced points. The
rules sentence depends only on whether whoever is looking has chosen: not on who else has, nor on
any death. No sign, such as "+" or "pelo menos", goes beside a friend's points.

**Order and places.** Most points first; equal points stay in draft order. A place is one more than
the number of friends with more points, so ties share a place and the next one is skipped: 1º, 1º,
3º, 4º. With no recorded death, the four are in draft order and have no place.

**Who is ahead, or who won.** The year is over from 00:00 on 1 January of the next year, in
`America/Sao_Paulo`. The server decides this when it builds the page. The first row that applies:

| Case | Year still running | Year over |
| --- | --- | --- |
| No recorded death | Nobody has scored yet | Nobody scored, so all four won |
| A player who has not chosen | Who is ahead, without the captains' extra points | See below |
| Anyone else | Everyone in first place is ahead | Everyone in first place won |

- "See below": the page says that who won appears after their own choice, and names nobody.
- Before the year is over nobody has won, even with a lead no one can reach.
- Later records, undos and captains still count, so the winners can change after the year too.

**When it changes.** The page still loads once and does not poll.
- After one's own record, undo or choice of captain, the page that comes with the answer has the new
  scoreboard, without a reload.
- What others record or choose appears on a reload, as the sentences below the lists already say.
- Correcting a name changes no points.
- **For a screen reader**, the section has a level 2 heading, and the friends are an ordered list
  that reads name, place and points as text. It is not announced when it changes. The message and
  focus after a record, an undo or a choice stay as they are.

**Interface text**, in `lib/messages/`; names and 2027 are examples:

| Where | Text |
| --- | --- |
| Heading | Placar |
| Rules | Cada acerto vale 1 ponto. Se for o capitão, vale 2. |
| Rules, to a player who has not chosen, first sentence | Por enquanto, cada acerto vale 1 ponto. |
| Next sentence | O ponto extra dos capitães aparece depois que você escolher o seu. |
| No death, year running | Ninguém pontuou ainda. |
| No death, year over | Zero a zero! Ninguém pontuou em 2027, então os quatro venceram. |
| Ahead, one | Na frente: Ana. |
| Ahead, more than one | Empatados na frente: Caio, Ana e Duda. |
| Ahead, not chosen, one | Na frente, sem o ponto extra dos capitães: Ana. |
| The same, more than one | Empatados na frente, sem o ponto extra dos capitães: Ana e Duda. |
| Year over, not chosen | Quem venceu em 2027 aparece depois que você escolher o seu capitão. |
| Won, one | Venceu em 2027: Ana. |
| Won, more than one | Venceram em 2027: Ana e Duda. |
| Place; points | 1º lugar; 0 pontos / 1 ponto / 2 pontos |

A friend with no name is "Amigo sem nome", in the sentences too. Names in a sentence are in draft
order.

**Earlier statements**: none is amended.

## Out of scope
- `captain-choice`, `death-record` (done): who may choose, record and undo, and when.
- `season-lists` (done): the lists and their marks, which show where the points come from.
- `unlisted-death`: people in no list, who are worth nothing.
- `season-history`: a way in to past years and their results. The address of each year keeps its
  scoreboard. `scoreboard-image`: any image. `notifications`: telling who scored or won. All three
  are bound by "What each friend sees": an image in the group would tell a captain.
- Points on `/` or on the draft page; points beside each name; a history of the points.
- Points appearing without a reload when another friend records a death.
- Closing a year, so that its points no longer change; a tie-break; anything about money.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Turns are
Caio 1, 8, 9, 16, 17; Ana 2, 7, 10, 15, 18; Duda 3, 6, 11, 14, 19; Bia 4, 5, 12, 13, 20. Eva
replaced Bia after the draw. Tests of stored records use the disposable Postgres. "By hand" results
go in `docs/accessibility.md`.

**The example.** The captains are turns 2 (Ana), 3 (Duda) and 4 (Bia); Caio has none. The deaths are
turn 1 on 1 January 2027, turns 6 and 11 on 28 July, and turn 2 on 31 December. The draft of 2028
also has 20 picks and a death on its turn 5, which gives nothing here. Today is 15 January 2028:

| Who is looking | Friends in order, with place and points | Sentence |
| --- | --- | --- |
| Ana, Duda, Bia, Eva | Ana 1º 2, Duda 1º 2, Caio 3º 1, Bia 4º 0 | Venceram em 2027: Ana e Duda. |
| Caio, no captain | Duda 1º 2, Caio 2º 1, Ana 2º 1, Bia 4º 0 | Quem venceu em 2027 aparece […] |
| Caio, then turn 1 | Caio 1º 2, Ana 1º 2, Duda 1º 2, Bia 4º 0 | Venceram […]: Caio, Ana e Duda. |

1. **Where and who.** With 20 picks, Caio, Ana and Eva each see "Placar" on `/seasons/2027`, before
   "As quatro listas" and, for a player, after "Seu capitão". With 0 or 19 picks, and in the views
   with no lists, it is not there.
2. **Points, order and places.** The example gives exactly its table. With no death, the four are in
   draft order with "0 pontos" and no place. Six points is what a friend has when all five of their
   names, captain included, have a death.
3. **No hint of a captain.** With the example's deaths, all that the server sends Caio before his
   choice is identical whether Ana's captain is turn 2 (dead) or 18 (alive), and Duda's 6 (dead) or
   3 (alive), both while the year runs and after it. His rules sentence is the same with no death,
   with only a captain's death, with only another's, and with no captain chosen by anyone.
4. **Ahead or won.** Each cell of "Who is ahead, or who won" gives its text, for one friend and for
   a tie. With the example's deaths, at 23:59 on 31 December 2027 in São Paulo Ana reads "Empatados
   na frente: Ana e Duda."; at 00:00 on 1 January 2028, "Venceram em 2027: Ana e Duda."
5. **Follows what is stored.** On 28 July 2027, with no other death, Caio records turn 6: the page
   that comes with the answer has Duda first with 1 point, and Bia sees it on her next load. After
   he undoes it, nobody has points. When he chooses a captain, the page that comes with the answer
   counts the others' captains 2. Correcting turn 6's name on the draft page changes no points.
6. **Private and usable.** What the server sends holds no email, record `id` or `normalized_name`,
   and no new log line. Message and focus after a record, an undo and a choice are those of today.
   Automated accessibility tests pass on the section with no death, with a tie, before one's choice
   and after the year. By hand, at 360 px and 1280 px, with four 80-character friends' names without
   spaces: nothing overlaps or scrolls sideways.

**Existing tests.** Those of this page, its lists, styles, captains and deaths were read, not run.
**No existing assertion changes**, if two things hold: `CaptainRoom` draws the scoreboard only when
the page tells it whether the year is over, as it draws the controls of `death-record` only with
their actions; and `OverView` keeps its shape. No setup changes either.

The closest that must hold unedited, and what each asks of the code:
- `app/deathPrivacy.db.test.ts:33-47`: the same page with Elis dead, whether or not she is Ana's
  captain. With the scoreboard on the page, it guards the points too;
- `app/captainPrivacy.db.test.ts:59-80` and `app/seasonLists.db.test.ts:156-176`: the same for any
  captain, no `"captain":"`, and no `"number":2` or `3`;
- `app/seasonLists.db.test.ts:219-228`: no `"number":` after the choice, with no deaths, so no list
  of points by turn is sent;
- `app/captainPrivacy.db.test.ts:109`: "Seu capitão", in these letters, is nowhere on Eva's page;
- `app/deathPrivacy.db.test.ts:118-125`: the first `"deaths":[` sent holds only turns and dates;
- `app/deathRecords.db.test.ts:49-55, 87-89, 135`: "Subiu a lomba em" followed by a number is only
  in marks; "Registrar morte" comes right after the lists' heading;
- `testing/captain.harness.ts:156-188`: it reads from "As quatro listas" to the next `</section>`,
  so the scoreboard is a section of its own, before the lists, and has no picked name;
- `components/draft/CaptainRoom.test.tsx:37-41, 87-89, 126`: the level 2 and 3 headings and what
  follows the level 1 heading, with no scoreboard asked for;
- `components/lists/SeasonLists.test.tsx:46-60, 74-80`: one level 2 heading, and only friends' lists
  at level 3, so the scoreboard is not inside `SeasonLists`;
- `components/draft/deathRecord.test.tsx:50-58, 148`, `deathRemoval.test.tsx:82-85` and
  `deathAnswers.test.tsx:51-57, 90`: the messages, word for word, and what is next to the button;
- `components/draft/captainFlows.test.tsx`: the whole file;
- `lib/draft/captain.test.ts:50-60`: the same view for any hidden captain;
- `app/captainPage.db.test.ts:152-157`: a query string changes nothing;
- `components/lists/listsStyles.test.tsx`: the whole file. New styles go in a sheet of their own,
  with the same checks.

## Edge cases
- **A tie that only the captains break**, or a lead they turn around: a player who has not chosen
  sees the tie or the other lead, and the sentence says that the extra points are missing.
- **Two friends compare screens** and see different points, because one has not chosen: the rules
  sentence explains it. Showing one's screen can tell a captain, as with the lists today.
- **An older page** keeps its points until a reload or one's own next record, undo or choice.
- **A page left open past midnight on 31 December** says "Na frente" until it arrives again.
- **A death undone after the year is over**: the winners change, for everyone, with no trace. The
  log line of `death-record` remains.
- **The draft is replaced or deleted while the page is open**: the scoreboard goes with the lists.
- **The deaths or the captains cannot be read**: the unavailable view, as today, never zero points.
- **A year drawn in December, before it starts**: "Ninguém pontuou ainda."
- **Two friends with the same name, or none**: told apart by picture. A sentence names both alike.
- **A friend no longer in `ALLOWED_EMAILS`** keeps their place and points. Their replacement has
  none, and sees everything.
- **Text such as `<b>x</b>`** in a friend's name is text.
- **JavaScript off**: the scoreboard can be read.
- **Logs**: none are added.
- **Rollback to the previous version**: the section goes; nothing stored changes.

## Open questions / assumptions
**Herald's defaults, awaiting the developer's confirmation** at this Brief's Checkpoint, most
consequential first:
1. **Before choosing a captain, a friend sees every death worth 1**, with a sentence saying so.
   Without this, 2 points for one death would tell who Ana's captain is. Set aside: hiding the
   scoreboard until the choice, which also tells nothing but leaves that friend with no scoreboard,
   maybe all year; showing "de 1 a 2 pontos" for every death, which is safe but hard to read.
2. **"Venceu" shows from 1 January of the next year**; until then the page says "Na frente". If a
   friend still has no captain, choosing one who has died can change who won. Set aside: waiting
   until all four have a captain, where one absent friend leaves the year with no winner; never
   saying it.
3. **A captain chosen after the person has died is worth 2.** It follows from open question 1 of
   `death-record`, and now shows in the points: a friend who waits can take a sure extra point. Set
   aside: counting 1 in that case. The app does not record when a captain was chosen, so it would
   need a migration, and a rule for deaths recorded late.
4. **With no death in the year, all four win**, at zero. It is the Quest Brief's rule as written:
   those tied for first all win. Set aside: saying that nobody won.
5. **Between "Seu capitão" and the lists**, on the page where deaths are recorded. Set aside: a page
   of its own; the points only inside each list; also a line on `/`, which needs new data there.

**Smaller defaults, awaiting confirmation with them:**

6. **Ties share a place and the next is skipped** (1º, 1º, 3º). Set aside: 1º, 1º, 2º.
7. **The change of points is not read out** after a record or an undo; the message about the death
   is. Set aside: adding "O placar mudou." to it, which changes texts that existing tests hold.
8. **Points with no breakdown**, since the marks in the lists show it. Set aside: "2 acertos".
9. **No new icon.** The crown means captain, so it does not mark who is ahead. Set aside: a trophy.
10. **The wording above.**

**Size**: six criteria, one new module in `lib/draft/`, no new screen: one pass. No split.

**Files shared with `pick-from-list`**, which merges first. This branch then takes `main` in,
reconciles and runs every check again. What that branch touches was read in its Brief, not in its
code. The two do not depend on each other: points follow the pick, not how its name was entered.

| File | What each changes | This branch, after the merge |
| --- | --- | --- |
| `lib/messages/messages.ts` | Here a new group after `death`; there `pick`, `names` | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section each | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Each its own entry | Keeps both |
| `guild-proposals/README.md` | Here one line; there maybe | Keeps both |
| `docs/quest-brief.md`, `docs/setup-guide.md` | Only there | Takes them |
| `lib/draft/draftState.ts`, `testing/draftPick.harness.ts` | Only there | Takes them |

`testing/captain.harness.ts` uses `draftPick.harness.ts`, but writes its picks straight to the
database, so the tests here need no registered names.

For Artificer:
- Compute the scoreboard with a pure function in a new `lib/draft/scoreboard.ts` that receives only
  the `OverView`, where hidden captains are already null, and never the stored captains. Then no
  hidden captain can reach the points. `turnsOf` gives the turns of each list, and a friend's
  captain is the name equal to `captain` in their own list, as in `SeasonLists`.
- `datesOpen(year + 1, today)` in `lib/draft/death.ts` already answers whether the year is over. The
  page passes the answer to `CaptainRoom`, as an optional prop.
- The section goes in `components/lists/`, and `CaptainRoom` draws it. Friends' names there are not
  headings.
- An ordered list with no visible numbers still has its place as text.

Owed to `docs/architecture.md` (Loremaster): "Room left for later features" (built, computed from
what each friend may see), "Access and privacy" (who sees a captain binds the points), and what the
earlier Briefs list at their ends.
