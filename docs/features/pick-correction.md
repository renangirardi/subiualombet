# Pick correction

## Context
A name typed in a hurry can be misspelled, and `docs/quest-brief.md` (criterion 7) lets its author,
and nobody else, fix the spelling. It happens on the page of `draft-board`, on the record of
`draft-picks`. It touches `app/`, `components/draft/`, `components/art/`, `lib/draft/`, `lib/db/`
and `lib/messages/`. No migration.

## Scope
**On `/seasons/[year]/draft`**, below each name the friend looking has picked, there is a button,
"Corrigir". It opens a dialog with the saved name, a reminder that only the spelling may change, and
a field already filled with the saved name. The friend can:
1. change the name and press "Salvar correção", or Enter. The dialog closes, and the board shows the
   new name without reloading; the others see it when they reload;
2. press "Voltar", or Escape. Nothing is saved and what was typed is dropped.

There is no second confirmation: the dialog shows the saved name and the new one together, and a
wrong correction can itself be corrected. A pick can be corrected any number of times, in any stored
draft, during the draft or after its 20th pick, whatever today's date.

**The record.** A correction changes only `name` and `normalized_name` (and `updated_at`) of one row
of `picks`. All of "The record" in `draft-picks` binds it: cleaning, 1 to 80 characters, a letter or
number, the unique `normalized_name` in a draft, and never another `number` or owner. A pick is not
a duplicate of itself, so its own case, accents, apostrophes and hyphens can change. The old name is
not kept, and the board does not mark a corrected name.

**The request** is a server action with `year`, `startedAt`, `number`, `current` and `name`.
`startedAt` and `number` say which pick; no record `id` reaches the browser. `current` is the saved
name the dialog showed: it keeps an old page from overwriting a newer correction. **The answer**
holds only `problem`:

| `problem` | When | Dialog and message | Focus |
| --- | --- | --- | --- |
| `null` | Saved, now or by an earlier copy | Closes; none | "Corrigir" of that turn |
| `name_taken` | Another pick of the draft has this name | Stays, with the text; yes | Field |
| `changed` | The pick no longer has the name `current` | Stays, with the text; yes | Field |
| `undone` | That draft is gone | Closes; only if the year has a newer one | See below |
| `failed` | Refused, or the database failed | Stays, with the text; yes | "Salvar correção" |

- Messages go in the dialog, right before its buttons, with the role `alert`. After `changed`, the
  saved name shown there is the one stored now, and saving again sends that one as `current`.
- `undone` acts as in `draft-picks`: the same text, below the turn line, with focus on that line;
  or, with no newer draft, no message and focus on the level 1 heading.
- All but `failed` arrive with the page as it is now.

The server decides in this sequence:
1. Not signed in, or no longer listed: `null`, saving nothing; the friend is sent to `/`.
2. Malformed: any of the five missing, repeated or not text; a `year`, `startedAt`, `number` or
   `name` that `draft-picks` would refuse; or no form at all: `failed`.
3. The year has no draft, or one with another `startedAt`: `undone`.
4. The friend is not one of the draft's four players: `failed`.
5. Turn `number` has no pick, or it is another friend's: `failed`.
6. The pick already has exactly this `name`: `null`, saving nothing.
7. Its name is not exactly `current`: `changed`.
8. Another pick of this draft has the same `normalized_name`: `name_taken`.
9. Save in one statement, which applies only to that turn of the season read in step 3, while it
   still has this owner and the name `current`. If it changes no row, or the database refuses, read
   again and decide once more from step 3. If that would save again, or fails: `failed`.

**Requests that cross.** Postgres settles them, by the unique rule and by step 9's condition. No
lock or stored flag is needed. The pick's own rules already give its answer:

| First to commit | Second | Stored | The second's answer |
| --- | --- | --- | --- |
| A correction to "Gal" | Another friend's new pick "Gal" | The correction | `name_taken` |
| A new pick "Gal" | Another friend's correction to "Gal" | The pick | `name_taken` |
| A correction to "Gal" | Another friend's correction to "Gal" | The first | `name_taken` |
| A correction of turn 1 | One of turn 1, to another name | The first | `changed` |
| A correction of turn 1 | One of turn 1, to the same name | The first | `null` |

**Beside the picking.** The two are independent. The dialog opens over the board, and opening,
closing or saving it leaves the text and the message of the pick field as they were. A correction
never changes whose turn it is. The two fields have different labels and ids.

**Interface text**, in `lib/messages/`; "Pele" is an example:

| Where | Text |
| --- | --- |
| Button; its accessible name | Corrigir; Corrigir Pele |
| Dialog title | Corrigir a grafia |
| In the dialog | Nome salvo: / the name / Corrija só a grafia. Trocar de pessoa não vale. |
| Field label; buttons | Nome corrigido; Salvar correção / Voltar |
| No letter or number; more than 80 characters | The texts of `draft-picks` |
| `name_taken` | Este nome já é de outra escolha deste draft. Confira a grafia. |
| `changed` | Este nome já tinha sido corrigido. Confira o nome salvo antes de tentar de novo. |
| `undone`, with a newer draft | The text of `draft-picks` |
| `failed` | Não foi possível salvar a correção. Tente novamente. |

"Corrigir" and "Salvar correção" share one new icon, a pencil, `correct` in `Icon`.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-picks`: "Only the turn line and the field depend on who is looking" | So does "Corrigir" |
| `draft-picks`: the picked name is all a turn with a pick adds | Its author also gets "Corrigir" |

## Out of scope
- `live-draft-room`: other open screens showing a correction without a reload. When it refreshes the
  board by itself, an open dialog and its text must survive: that is its part. So is a saved name
  that changes under an open dialog: an untouched field must follow it, or the dialog must say
  `changed`. As built, saving that field would put the old spelling back.
- `captain-choice`: it marks a pick, not a name, so a correction never moves the captain. The
  captain's name can be corrected like any other.
- `death-record`: it decides whether a pick with a recorded death can still be corrected, and
  whether a death keeps a copy of the name. Until then nothing depends on the name.
- `season-lists`: correcting from `/seasons/[year]`.
- Checking that the new name is the same person; see "Open questions", 1.
- Correcting for another friend, swapping or deleting picks, undoing a correction in one step.
- An API route: a server action, as for the pick.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Tests of
stored records use the disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **One's own picks, at any time.** With 9 picks, Caio's page has "Corrigir" on turns 1, 8 and 9
   only; with 20, each friend's has it on their own five. With none, nobody has it. A friend who
   replaced another after the draw never has it. A correction is saved after the 20th pick, and in
   2029 for the draft of 2027.
2. **Correct and save.** Caio's turn 1 is "Pele". "Corrigir" opens the dialog with "Pele" as the
   saved name and in the focused field. He types "  Pelé " and saves, by button or Enter: turn 1 is
   "Pelé", with the same `id`, number, owner and `created_at`; no other pick changes. The dialog
   closes, the board shows "Pelé", and focus is on "Corrigir Pelé". Duda sees "Pelé" on reload.
   - One's own "Pelé" can become "PELE" or "Pele", and "O’Neil" can become "O'Neil".
   - "Voltar" and Escape send nothing; opened again, the field has the saved name.
   - An empty field, "...", or 81 characters show their message in the dialog and send nothing; 80
     characters pass. A name that, once cleaned, is the saved one closes the dialog and sends
     nothing.
3. **No name twice.** With "Pele" (Caio's) and "Zico" (Ana's), Ana's correction to "PELÉ" gets
   `name_taken`: nothing is saved, and the dialog stays with the text, message and focus of the
   table. The same happens between two picks of one friend. Another year's names do not count. After
   Caio corrects "Pele" to "Cartola", "Pele" can be picked.
4. **Refusals and old pages.** Each of steps 1 to 8 saves nothing and gives its answer. That
   includes Ana sending a correction of Caio's turn, a turn with no pick, and a page of a draft
   since replaced (`undone`, with the new draft untouched). Caio has two tabs showing "Pele": one
   saves "Pelé"; the other sends "Pelê" and gets `changed`, "Pelé" stays, the dialog shows it, and
   saving again from there saves "Pelê". A repeated request gets `null` and saves nothing.
5. **Crossing requests.** Tests force every row of the table above, holding the first transaction
   open until the second waits on it, and find what it says stored and answered.
6. **Private and usable.** What the server sends for the board, and every answer, holds no email,
   record `id` or `normalized_name`. Logs are those of "Edge cases". A call that fails, or never
   reaches the server, shows `failed`. A correction on its way is sent once, and the dialog holds
   for 10 seconds, as for a pick. Automated accessibility tests pass on the board with the buttons,
   the dialog and every message. By hand, by keyboard, at 360 px and 1280 px, with 80-character
   names without spaces: the button sits below the picked name, which keeps today's width, and
   nothing overlaps or scrolls sideways.

**Existing tests.** Every test that renders the board, reads its markup or saves a pick was read.
**No existing assertion changes.** Setup only, if the board's new prop (which place is the
friend's) is required; they give it "none":
- `components/draft/DraftBoard.test.tsx:27-31`, `components/draft/pickBoard.test.tsx:20-26`,
  `components/draft/PickProvider.test.tsx:32-38`.

The closest that must hold unedited, and what each asks of the code:
- `app/draftPicks.db.test.ts:72-76`, through `testing/draftPick.harness.ts:108-122`: each friend's
  own turns read as friend and picked name only. So the `<li>` has no attributes, and the button's
  text is in no `<span>` of its own: its longer name is an `aria-label`;
- `app/draftPickPrivacy.db.test.ts:59-69`: the props still hold `"picks":["…","…"]`, so whose pick
  it is comes in another prop, with no email or `id`; `:109-143`: log lines whose event starts with
  `draft_pick`, so a correction's events start with `draft_correction`;
- `app/draftBoard.db.test.ts:56, 192`: identical HTML without picks; `:58-65`: its markup;
- `components/draft/DraftBoard.test.tsx:38-41, 74-85, 130-135`: turns without a pick, and no button,
  field or form with no pick;
- `components/draft/pickBoard.test.tsx:69-87, 91-100`: the picked name right after the friend's;
- `components/draft/PickProvider.test.tsx:98-143`: the pick's message right after the turn line, or
  right before the field's button. It renders the board with no provider of corrections;
- `components/draft/PickField.test.tsx`: the field, its form and one alert at a time;
- `components/draft/pickStyles.test.tsx:58-72` and `draftStyles.test.tsx:62-77`: the lists of focus
  rings, so the new parts reuse `.input`, `.button` and `.secondary`;
- `ConfirmDialog.test.tsx`, `ConfirmButtons.test.tsx`, `UndoDraft.test.tsx` and
  `draftUndoFlows.test.tsx` in `components/draft/`: the shared parts, as `draft-picks`
  lists them (not read again here);
- `components/art/iconEntryPoint.test.tsx:194-223`: `correct` used as a literal;
- `app/draftBoardPage.test.tsx:74-85`: the drawing stays the last element of the page;
- `app/draftBoardAccess.db.test.ts:91-96`: one `findSeasons` per load;
- `lib/db/picks.db.test.ts:68-84`: `findSeasons` gives a pick's three fields and no `id`;
- `app/draftPickRefusals.db.test.ts`, `app/draftPickRace.db.test.ts`,
  `app/draftPickUnavailable.test.ts`, `lib/draft/planPick.test.ts`: the pick's rules do not change.

## Edge cases
- **Another person's name typed as a "correction"**: saved. The app cannot tell; the dialog says it
  is not allowed, and the friends judge (Quest assumption 4). Nothing on the board shows it.
- **A name is freed by a correction**: anyone may then pick it, or correct to it.
- **Two friends exchanging names at the same time**: at most one is saved, and the other is
  refused. A deadlock is a refusal like the others.
- **A pick sent again after its name was corrected**: `turn_over`, as `draft-picks` decides.
- **Two tabs correct the same pick to the same name**: both `null`; one save and one log line.
- **An older page**: it may show an old name (`changed`) or lack "Corrigir" on a new pick.
- **The draft is gone**: a pick blocks the undo, so only a deletion by hand leads to `undone`.
- **The dialog closed with the correction on its way** (after 10 seconds): "Corrigir" does nothing
  until the answer. A message that arrives then goes in that turn, below the picked name, until a
  "Corrigir" is pressed; focus moves only if it was lost.
- **Another friend signs in on the same browser, in another tab**: the old page gets `failed`.
- **A friend removed from `ALLOWED_EMAILS`**: nobody can correct their picks while they are off it.
- **Text such as `<b>x</b>`** is always shown as text, in the button's accessible name too.
- **JavaScript off**: the button does nothing.
- **Logs**: `draft_correction_saved` (info), with the friend's `id`, the season's `id`, the year and
  the number; `draft_correction_refused` (warning), with the friend's `id` and a reason
  (`bad_request`, `not_a_player`, `not_own_pick`, also for a turn with no pick);
  `draft_correction_failed` (error), with the error code and what is known of the friend's `id` and
  the year. The other answers log nothing. Never a name, old or new, an email or the text sent.
- **Rollback to the previous version**: corrected names stay; the button is gone.

## Open questions / assumptions
**Decided by the developer on 2026-12-25**, at this Brief's Checkpoint:
1. **Nobody is told that a name was corrected.** With no deadline and no mark, a friend could change
   a pick to someone who has just died, and the app would show nothing. Decided: no mark, as in the
   approved split (no new data) and Quest assumption 4. Set aside: keep the first name and show it
   beside the corrected one. That adds a column to `picks`, and corrections made before it would
   have no first name to show.

**Herald's defaults, all confirmed by the developer on 2026-12-25:**

2. **"Corrigir" sits below each of one's own names**, always visible, and says the name to screen
   readers. Set aside: one button for the page, then choosing which name.
3. **No second confirmation**: the dialog is the only step. Set aside: "Confirmar esta correção?"
   after it, as for a pick.
4. **An unchanged name closes the dialog**, sending nothing. Set aside: a message.
5. **No deadline**: after the 20th pick and in earlier years too (Quest assumption 4). Set aside:
   until the draft ends, or until the year does.
6. **An old page never overwrites a newer correction**: it gets `changed`. Set aside: the last one
   to save wins.
7. **No message after a saved correction**: the new name on the board, and focus on its button, say
   it. Set aside: a "saved" message.
8. **The wording above**, and a pencil as the icon.

**Size**: six criteria, no table, no new screen, one new module in `lib/draft/`: one pass.

For Artificer:
- `useConfirmedAction` closes on every answer and `useModal` focuses "Voltar". Here the dialog stays
  open on three answers and focuses the field. Extend them without changing what the start, the
  undo and the pick do, or write this feature's own.
- What draws the `undone` message and moves focus must outlive the board, as `PickProvider` does.
- Reuse `cleanPickName`, `normalizePickName` and `turnPosition`; decide by reading again, not by the
  error code. Update `docs/codemap.md`, which still plans `app/api/picks/[id]/route.ts`.

For Sentinel: `holdEach` in `app/draftPickRace.db.test.ts` shows how to hold a request; an
`AFTER UPDATE` trigger on `picks` does it for a correction, once the unique index has its new name.

Owed to `docs/architecture.md` (Loremaster), where the code already differs or will:
- "API": corrections are a server action, not `PATCH /api/picks/[id]`; starts and picks are too.
- "Draft integrity": a correction also requires the name its author saw.
- "Tables": `name` is cleaned, not "as typed"; `normalized_name` ignores the kind of apostrophe and
  hyphen. "Decisions that may need revisiting" repeats that punctuation always counts.
- What the earlier Briefs list at their ends.
