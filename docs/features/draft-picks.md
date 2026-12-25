# Draft picks

## Context
This is the draft itself (`docs/quest-brief.md`, criteria 4, 5, 6 and 8): the friends take turns
naming famous people until each has five. It happens on the page of `draft-board`, and the first
pick ends the undo of `draft-undo`. It touches `app/`, `components/draft/`, `components/art/`,
`lib/draft/`, `lib/db/`, `lib/messages/`, `docs/setup-guide.md` and `prisma/` (one migration).

## Scope
**On `/seasons/[year]/draft`**, the friend on turn can:
1. type a name and press the button, or Enter;
2. read a confirmation that shows the name as it will be saved;
3. confirm, or go back. Going back saves nothing, and keeps the turn and the typed text.

The server checks everything again and saves the pick. Its author sees the result without reloading;
the others see it when they reload. Any stored draft with fewer than 20 picks accepts picks,
whatever today's date.

**The turn** is computed, never stored. With `n` picks saved, the next turn is `n + 1`; its owner
comes from the existing `turnPosition`. With 20 picks the draft is over. For the order Caio, Ana,
Duda, Bia: with 0 picks it is Caio's turn (1); with 3, Bia's (4); with 4, Bia's again (5); with 19,
Bia's (20); with 20, nobody's.

**What the board shows**, from top to bottom: heading, turn line, explanation, field, link back,
rounds. A message about a pick goes right before the field's button, or below the turn line when
there is no field. Only the turn line and the field depend on who is looking.

| Picks | Friend on turn | Everyone else |
| --- | --- | --- |
| 0 | "É a sua vez!", then "Quem começa:" with picture and name; field | "Quem começa:" as today |
| 1 to 19 | "É a sua vez!"; field | "Agora é a vez de:" with picture and name; no field |
| 20 | "O draft terminou: cada um tem seus cinco nomes."; no field, no explanation | The same |

In the rounds, a turn with a pick also shows the picked name, distinct from the friend's. A turn
without one looks exactly as it does today.

**The record**, table `picks`: `season_id`, `season_player_id`, `number`, `name`, `normalized_name`,
plus `id` and timestamps. These rules belong to the record, so they also bind `pick-correction`:
- `number` is 1 to 20. Unique: (`season_id`, `number`) and (`season_id`, `normalized_name`).
- `name` is the typed text in Unicode NFC, with each run of white space made one space, control and
  invisible characters removed (Unicode's format and default-ignorable ones), and no space at either
  end. It then has 1 to 80 characters (Unicode code points) and at least one letter or number, of
  any alphabet.
- `normalized_name` is `name` in lower case, without accents, with every apostrophe or single quote
  made `'` and every hyphen or dash made `-`. It only finds duplicates and never leaves the server.
  "Pelé", "PELE" and "  pelé " are the same, and so are "O’Neil" and "O'Neil"; "P. Silva" and
  "P Silva" are not, nor are "Łukasz" and "Lukasz".
- The ranges of `number` and of the length of `name` are also database checks.
- **Deletion**: the app never deletes a pick or changes its number or owner. A pick blocks the
  deletion of its season and of its player: restrict, never cascade.

**The request** is a server action with `year`, `startedAt`, `number` and `name`. `startedAt` keeps
a pick made on an old page out of a newer draft. `number` keeps a double tap from taking two turns,
since the last friend of a round also opens the next. **The answer** holds only `problem`:

| `problem` | When | Message | Focus |
| --- | --- | --- | --- |
| `null` | Saved, now or by an earlier copy of this request | None | Turn line |
| `name_taken` | The draft already has this name | Yes; the text stays | Field |
| `turn_over` | That turn has another pick, or is not next | Yes; field empty or gone | Turn line |
| `undone` | That draft is gone | Only if the year has a newer one | Turn line, or heading |
| `failed` | Refused, or the database failed | Yes; the text stays | Button of the field |

All but `failed` arrive with the page as it is now. The server decides in this sequence:
1. Not signed in, or no longer listed: `null`, saving nothing; the friend is sent to `/`.
2. Malformed: any of the four missing, repeated or not text; a `year` that is not four digits from
   2000 to 2100, a `number` that is not plain digits from 1 to 20, a `startedAt` that `draft-undo`
   would refuse, a `name` that breaks the rules above, or no form at all: `failed`.
3. The year has no draft, or one with another `startedAt`: `undone`.
4. The friend is not one of the draft's four players: `failed`.
5. Turn `number` has a pick: `null` if it is this friend's, with the same `name`; else `turn_over`.
6. `number` is not the next turn: `turn_over`.
7. The next turn is another friend's: `failed`.
8. A pick of this draft has the same `normalized_name`: `name_taken`.
9. Save, for the very season read in step 3. If the database refuses because of another request,
   read again and decide once more from step 3. If that would save again, or fails: `failed`.

**The undo**, on `/`. Its button is there only while the draft has no pick; after that, the order
and the link stay and nothing explains the absence. The undo gains the answer `picked`:
- It is decided after `replaced` and before the deletion: that draft has a pick.
- If the deletion fails, the server looks again. If the same draft now has a pick, the answer is
  `picked`; otherwise, or if that look fails too, `failed`, logging the deletion's own error.
- The page arrives as it is now, without the undo button. **The message takes the button's place**,
  below the link, with the role `alert`. **Focus goes to the heading "Ordem do draft de 2027"**,
  also when "Sorteio da ordem" is on the page. If `/` no longer shows that year, the rule of
  `draft-undo` stands: no message, and focus on the heading of the order shown.

**The undo and a pick at the same time.** Postgres settles it: saving a pick needs its season to
exist, and deleting a season needs it to have no pick. Whichever commits first wins and the other is
refused whole. No other lock, queue or stored flag is needed.

| First to commit | Stored | The pick's answer | The undo's answer |
| --- | --- | --- | --- |
| The pick | Season, four players, the pick | `null` | `picked` |
| The undo | Nothing of that draft | `undone` | `null` |

**Interface text**, in `lib/messages/`; 2027 is an example:

| Where | Text |
| --- | --- |
| Turn line | É a sua vez! / Agora é a vez de: / O draft terminou: cada um tem seus cinco nomes. |
| Field label; its button | Nome da pessoa famosa; Escolher este nome |
| Confirmation | Confirmar esta escolha? / the name / Confira se está escrito certo. |
| Confirmation buttons | Confirmar escolha / Voltar |
| No letter or number, before confirming | Escreva um nome com pelo menos uma letra ou número. |
| More than 80 characters, likewise | O nome pode ter no máximo 80 caracteres. |
| `name_taken` | Este nome já foi escolhido neste draft. Escolha outro. |
| `turn_over` | Essa vez já tinha um nome salvo. O draft abaixo está atualizado. |
| `undone`, with a newer draft | O draft que você viu foi desfeito. Este é de um novo sorteio. |
| `failed` | Não foi possível salvar a escolha. Tente novamente. |
| Undo, `picked` | O draft já tem escolhas, então o sorteio não pode mais ser desfeito. |

The field's button and "Confirmar escolha" share one new icon, a check mark, `pick` in `Icon`.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-board`: the page "only shows; nothing on it changes the draft" | It also takes picks |
| `draft-board`, criterion 2: "All four friends see the same" | The same order, turns and names |
| `draft-undo`, criterion 1: an undo button "whenever `/` shows an order" | Until the first pick |
| `draft-undo`: a pick that blocks the deletion gives `failed` | It gives `picked` |

**Setup guide**, "Repeat a test draft": the undo works only before the first pick. For a draft with
picks, a new `DELETE FROM picks` statement comes before the season's. Both name the year and spare
any season not started by an `@example.com` address.

## Out of scope
- `pick-correction`: any change to a saved pick. Until it is built, a misspelled name stays.
- `live-draft-room`: other open screens changing without a reload, and any refresh button.
- `captain-choice` and `season-lists`: captains, the lists side by side, `/seasons/[year]`.
- `season-history`: importing lists of past years.
- Skipping or replacing an absent friend, a turn timer, deleting a pick, undoing after a pick.
- Suggesting names, or checking that a person exists, is famous or is alive.
- Telling that two different spellings or a nickname are one person; the friends judge.
- An API route: a server action, as for the start and the undo.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Tests of
stored records use the disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **Twenty turns.** From 0 to 20 picks, each made through the action by the friend on turn, every
   load shows each friend what the board table says, and each saved name in its own turn. Each
   friend ends with five. With 20 there is no field, and a repeated or forged request saves nothing.
2. **Confirm, then save.** On turn 1 Caio types "  Pelé " and presses the button or Enter: the
   confirmation shows "Pelé" and nothing is saved. "Voltar" and Escape close it, saving nothing,
   with the text still in the field. "Confirmar escolha" saves one pick: number 1, "Pelé", Caio's.
   An empty field, "...", or 81 characters show their message and open no confirmation; 80 pass.
3. **No name twice.** With "Pelé" saved, by oneself or another, "PELE" and " pele" get `name_taken`:
   nothing is saved, the turn is kept, and the text stays in the field with the message and focus.
   "Pelé" is accepted in another year's draft, and "P Silva" after "P. Silva".
4. **One name per turn, from its owner.**
   - Bia sends turn 4 twice at once, same name: one pick, both `null`, and turn 5 stays open.
   - The same with two names: one pick; the other gets `turn_over`.
   - Each refusal of steps 1 to 7 saves nothing and gives its answer. That includes Ana sending
     Caio's turn, a friend who replaced another after the draw, and a pick from a page older than an
     undo and a new start of 2027, which gets `undone` and leaves the new draft without picks.
5. **The first pick ends the undo.** With no pick `/` offers the undo to all four; with one, to
   nobody, and the order and link remain. An undo from an older page gets `picked`, deletes nothing,
   and puts message and focus where Scope says. Tests force both rows of the race table, holding
   the first transaction open until the second waits on it. The guide's two statements, run in
   order, delete a made-up friend's draft with picks and spare one that a real address started.
6. **Private and usable.** What the server sends for the board and `/`, and every answer, holds no
   email, record `id` or `normalized_name`; `/` gets no picked name. Logs are those of "Edge cases".
   A call that fails, or never reaches the server, shows `failed`. A pick on its way is sent once,
   and the confirmation holds for 10 seconds, as for an undo. Automated accessibility tests pass on
   the three states of the board, the confirmation and every message. By hand, by keyboard, at 360
   px and 1280 px, with an 80-character name without spaces: nothing overlaps or scrolls sideways.

**Existing tests.** Every test that uses the board, a stored draft, the undo or the guide was read.
The sign-in suites, which also load `/`, were only searched: none stores a draft. **One assertion
changes**: `app/draftBoard.db.test.ts:55`, that all four get identical HTML (amends `draft-board`,
criterion 2). Caio, on turn, now has the field. It becomes: the other three
get identical HTML, and lines 56-63 hold for all four pages.

Setup only, because a season is read with its picks and the screens are given more:
- `testing/useTestDatabase.ts:14-16`: picks are deleted before seasons;
- `app/draftBoardPage.test.tsx:19-26`, `app/draftUndoUnavailable.test.ts:17` and
  `lib/draft/planUndo.test.ts:11-14`: the made-up season gains an empty list of picks;
- `components/draft/DraftBoard.test.tsx:28, 181`: the board's new props, no picks, not on turn;
- the order given to `/`, with no pick: `components/draft/DraftSection.test.tsx:26, 115`,
  `boardLink.test.tsx:18-22`, `draftUndoFlows.test.tsx:16`, `draftUndoRefusals.test.tsx:12-16`,
  `StartDraft.test.tsx:20-24`, `StartDraftPending.test.tsx:14-18`;
- `components/draft/UndoDraft.test.tsx:28, 30`: only if `UndoDraft` needs a new prop.

Every other assertion holds unedited. The closest:
- `components/draft/DraftBoard.test.tsx:33-36, 69-80`: the friend's name is the last `span` of
  a turn without a pick; `:42-56`: six headings, so the turn line and field add none;
  `:58-67, 134-138`: "Quem começa:", its markup and the explanation; `:125-130`: no button, field
  or form for someone not on turn; `:163-176`: six pictures; `:184-195`: one link;
- `testing/draftBoard.harness.ts:39-58` reads that markup, so `app/draftBoard.db.test.ts:56-64, 75,
  99, 154-156, 164-172, 183, 197-199` hold; `:87, 121, 168`: a plain `<p>` in "no draft";
  `:134-136, 184-189`: Ana and Eva, not on turn, get the same page;
- `app/draftBoardAccess.db.test.ts:66-67`: no query before the access check; `:80-88`: nine records,
  `"players":[`, no `@`, no `id`; `:94-95`: one `findSeasons` per load, and no log;
- `app/draftBoardPage.test.tsx:61-120` and `app/draftBoardUnavailable.test.ts:48-90`: their stand-in
  has only `findSeasons`, so the board reads its picks through it;
- `lib/db/seasons.db.test.ts:65-74`: `findSeasons` gives no friend's `id`, so whose turn it is is
  matched on the server by email; `:190-197, 253-298`: deletions without picks; `:219-231`: the
  guide's first `DELETE FROM seasons`; `:301-313`: `deleteSeason` still throws when blocked;
- `lib/draft/planUndo.test.ts:18-76`: the undo's steps without picks, in the same order;
- `app/draftUndo.db.test.ts:85-129, 133-298`, `draftUndoPrivacy.db.test.ts:46-87`: the undo
  without picks;
- `app/draftUndoRefusals.db.test.ts:205-243` and `app/draftUndoUnavailable.test.ts:66-93`: a
  deletion that fails with no pick is still `failed`, with one log line and no revalidation;
- `components/draft/UndoDraft.test.tsx:59-61, 133-185`, `draftUndoFlows.test.tsx:69-141` and
  `draftUndoRefusals.test.tsx:82-166`: messages and focus of the answers that exist today;
- `components/draft/DraftSection.test.tsx:89-155, 208-210`, `boardLink.test.tsx:48-101`: `/`;
- `testing/draftUndo.harness.ts:18` and `app/draftPrivacy.db.test.ts:71-73`: `order` stays first in
  the state, beginning with `year` and `startedAt`;
- `components/draft/draftStyles.test.tsx:62-77`: four focus rings in `draft.module.css`, so the
  field and the turn line are styled in a new stylesheet, which gets the same checks;
- `ConfirmDialog.test.tsx`, `ConfirmButtons.test.tsx`, `ConfirmDraft.test.tsx` in
  `components/draft/`, and `components/art/iconEntryPoint.test.tsx:194-223`: shared parts, and
  `pick` used as a literal;
- `app/draftOrder.db.test.ts`, `app/draftStartRefusals.db.test.ts`, `app/startDraft.test.ts`,
  `app/draftUnavailable.test.ts`, `app/page.test.tsx` and the sign-in suites: no pick is stored.

## Edge cases
- **A retry after a lost answer**: the same name gets `null`; another name gets `turn_over`.
- **The friend also has the next turn** (4 to 5, and so on): after a pick, "É a sua vez!" stays and
  the field is empty. It is also emptied for any other turn or draft.
- **An older page**: it may offer a turn already used (`turn_over`), or not yet show a new turn.
- **The draft is undone while the confirmation is open**: `undone`. With no newer draft, the page is
  "no draft", with focus on its level 1 heading.
- **The confirmation closed with the pick on its way, or no answer at all**: as for an undo.
- **A friend replaced in `ALLOWED_EMAILS` after the draw**: the new one sees the board and never has
  a turn. On the turn of the one who left, the draft stops until the address is listed again.
- **Another friend signs in on the same browser, in another tab**: the old page's pick is `failed`.
- **1 January, or an earlier year**: a draft in progress goes on by its address.
- **Text such as `<b>x</b>`** is a name like any other, always shown as text.
- **A message** goes when the button is pressed again, or on a reload.
- **JavaScript off**: the board can be read; the field does nothing.
- **Logs**: `draft_pick_saved` (info), with the friend's `id`, the season's `id`, the year and the
  number; `draft_pick_refused` (warning), with the friend's `id` and a reason (`bad_request`,
  `not_a_player`, `not_on_turn`); `draft_pick_failed` (error), with the error code and what is known
  of the friend's `id` and the year. An undo stopped by a pick logs `draft_undo_refused`, reason
  `has_picks`. `name_taken`, `turn_over`, `undone` and a repeated request log nothing. Never a
  picked name, a friend's name, an email or the text sent.
- **Rollback to the previous version**: picks stay stored but unseen. `/` offers the undo again, and
  it fails, because the database still blocks it.

## Open questions / assumptions
**The split** was approved by the developer on 2026-12-25: `draft-picks` now, `pick-correction`
`planned`.

**Herald's defaults, all confirmed by the developer on 2026-12-25** at this Brief's Checkpoint:
1. **An absent friend stops the draft**, with no skip or substitute (Quest assumption 3). After the
   first pick, one who leaves for good stops that year's draft with no way out in the app. Set
   aside: skip or substitute, as a later entry.
2. **A mistaken draw noticed after the first pick has no fix in the app.** Set aside: allowing the
   undo until a later pick, which contradicts the approved `draft-undo`.
3. **Picking happens on the draft page**, above the rounds. Set aside: on `/`.
4. **Names have 1 to 80 characters and a letter or number**, and are cleaned as in "The record", a
   little narrower than the architecture's "stored as typed". Set aside: storing the exact text.
5. **Same name**: case, accents and extra spaces are ignored. Set aside: punctuation too. Changed
   with the developer's approval at the Warden Checkpoint, 2026-12-25: the kind of apostrophe or
   hyphen is ignored too, since a phone and a computer type different ones. "The record" also
   removes invisible letters, so that no name looks empty.
6. **A duplicate is found on confirming.** Set aside: a warning before the confirmation as well.
7. **Any unfinished stored draft accepts picks.** Set aside: only the current and next years.
8. **The others reload to see a pick** until `live-draft-room`. Set aside: a refresh button.
9. **"Quem começa:" stays until the first pick**, then whose turn it is, then the end. Set aside:
   "Agora é a vez de:" from the start.
10. **The wording above**, and a check mark as the icon. Set aside: a message after a saved pick.
11. **`/` does not say why the undo is gone**, except to a friend who tried it. Set aside: a note.

**Size**: six criteria, one table, no new screen or `lib/` folder. The undo block stays here: alone
it has nothing to test, and without it `/` would offer an undo that always fails.

For Artificer:
- Whoever draws the message and moves focus must outlive the field, the board and the undo button.
  Today `UndoDraft` and `useDraftUndo` take a missing `draft` as "that order has left the page".
- After a refused save or deletion, decide by reading again, not by the error code: Postgres has
  two codes for a blocked deletion, and one save can break two unique rules.
- Create the foreign key to `seasons` before the one to `season_players`, so that a pick and an undo
  should lock in the same order. A deadlock, if any, is a refusal like the others.
- Tests read `<h1>` and the `<p>` of "no draft" without attributes; add focusability by script.
- Share `ConfirmDialog` and `useConfirmedAction`. Update `docs/codemap.md`, which still plans a pick
  route.

For Sentinel: `stored()` in `testing/draft.harness.ts` is compared whole in many tests, so count
picks apart. `readBoard` reads friends' names only in turns without a pick.

Owed to `docs/architecture.md` (Loremaster): "API" (a server action, not
`POST /api/seasons/[year]/picks`), "Tables" (`name` is cleaned; `normalized_name`
ignores the kind of apostrophe and hyphen; deletion is restricted), "Draft integrity" (the undo
race, the answers' names), and what earlier Briefs list at their ends.
