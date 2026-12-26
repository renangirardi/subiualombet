# Correction from the list

## Context
Picks come from the list of registered names, but "Corrigir" still takes any text. This last of
three slices closes that way around the list, and keeps criterion 7 of `docs/quest-brief.md`: only
the author corrects a pick, and only its spelling. It touches `app/`, `components/draft/`,
`lib/draft/`, `lib/messages/`, `lib/names/`, `testing/` and `docs/setup-guide.md`. No migration,
route, icon or dependency.

## Scope
**On `/seasons/[year]/draft`**, "Corrigir" stays where it is, for the same friends and with no
deadline. It now has two steps:
1. **The list**: the dialog of `pick-from-list`, for this correction. The friend presses a name,
   registers a missing one, or uses another spelling of the saved name.
2. **The confirmation**: the saved name and the new one, together. "Salvar correção" saves.

"Voltar" and Escape, in either step, save nothing, drop the search and put focus on "Corrigir".

**The list** is one component for picks and corrections. "The search", "How the names arrive",
"Registering from the search" and "Where the button shows" in `pick-from-list` hold here too. What
differs:
- The title is "Corrigir a grafia". Before the search come the saved name and the reminder that only
  the spelling may change. Both are the dialog's description.
- **The search starts with the saved name**, focused and selected: typing replaces it, and one
  letter can also be fixed in place.
- **The saved name**, where the list has exactly that spelling, has the mark "Nome salvo". Pressing
  it does nothing, as with a picked name.
- **Names of the draft's other picks** have "Já escolhido", as today. The pick being corrected does
  not count: if it is "Pelé" and the list has "Pele", "Pele" has no mark and can be chosen.
- What the text offers, first row that applies:

| The text, once cleaned | What shows |
| --- | --- |
| Is empty, has no letter or number, or is exactly the saved name | Nothing |
| Is not registered in any spelling | As in `pick-from-list`: register it, or why it cannot be |
| Is exactly the registered spelling | Nothing: the name is in the list |
| Is another spelling of the saved name, registered | The button "Usar a grafia", with its hint |
| Any other | Nothing: the name is in the list |

**Another spelling of the saved name.** "Pele" and "Pelé" are the same name to the list, which keeps
the first one registered. So with the list alone, a wrong accent, capital letter, apostrophe or
hyphen could never be corrected. "Usar a grafia “Pelé”" opens the confirmation with the text as
typed. It changes that pick only: the list still says "Pele", and the app still never changes a
registered name. It goes where the button to register goes when names are found.

**Registering the right spelling.** "Pelle" is picked and registered, and "Pelé" is not. The friend
types "Pelé", registers it, and the confirmation opens. The name stays registered even if they go
back. **Consequence:** the list then has "Pelle" and "Pelé" side by side, and "Pelle" is free for
anyone to pick, though it is the same person. The app cannot tell; see "Open questions", 2.
- Registrations share one hold: while one sent from either list is on its way, neither sends
  another, for up to 10 seconds. An answer after its dialog closed opens nothing.
- After `repeated`, the confirmation opens with the registered spelling; if that is exactly the
  saved name, or is now another pick's, the list stays, with it marked.

**The confirmation** has the saved name, the new name, the reminder, any message, and the buttons.
Focus starts on "Voltar". While a correction is on its way it is sent once, and the dialog holds for
10 seconds, as today.

**The server** accepts only registered names. The request keeps its five values, and `problem` gains
`not_registered`. Steps 1 to 8 of "The request" in `pick-correction` stand, in that order. Then:
- 9. No registered name has the same `normalized_name`: `not_registered`, saving nothing.
- 10. Save **the text sent**, once cleaned, as step 9 there says, deciding again if refused.

So the pick may differ from the registered spelling only in what `normalized_name` ignores. A new
pick still gets the registered spelling, as `pick-from-list` says.

| `problem` | The confirmation | Message | Focus |
| --- | --- | --- | --- |
| `null` | Closes | None | "Corrigir" of that turn |
| `name_taken`, `changed`, `not_registered` | Stays | Before its buttons | "Voltar" |
| `failed` | Stays | Before its buttons | "Salvar correção" |
| `undone` | Closes | As today | As today |

After `changed`, the saved name shown is the one stored now, and saving again sends it as `current`.
An answer that arrives after the dialog closed acts as in `pick-correction`; `not_registered` is
told in that turn too.

**What happens around the open dialog**; the page keeps polling:

| Event | The list | The confirmation |
| --- | --- | --- |
| The saved name changes; the search still has the old one | Name, mark and search follow | — |
| It changes; the search has other text | Name and mark follow; the text stays | — |
| It changes to another name than the new one | — | It follows; `changed` shows at once |
| It becomes the new name | — | No message; saving closes, unsent |
| It changes with the correction on its way | — | It follows; nothing said until the answer |
| Another pick takes or frees a name | The mark changes; focus stays | Nothing; the server decides |
| New picks, the 20th included; a notice | Stays | Stays |
| The draft is undone or replaced | Closes, as `undone` | The same |
| The pick is deleted by hand | Closes, no message; turn line | The same |
| Another friend signs in on this browser | Stays; a correction gets `failed` | The same |
| The session is lost | The browser goes to `/` | The same |

- Nothing here moves focus while the dialog stays, nor scrolls the page. Nothing is announced in
  either step, nor between them. **Exception, decided by the developer on 2026-12-26:** when the
  focused control of the list leaves it, as the name or button may when the saved name changes,
  focus goes to the search field.
- `not_registered` follows the rule of `live-draft-room` for `name_taken` when the saved name
  changed on the way: the message is `changed`. A lost answer is still taken as saved.
- A death recorded meanwhile changes nothing: it belongs to the pick, and a name with a recorded
  death can still be corrected, as `death-record` says.

**Interface text**, in `lib/messages/`; names are examples:

| Where | Text |
| --- | --- |
| List: title; saved name; reminder | As in today's dialog |
| Mark of the saved name | Nome salvo |
| Button, with the icon `correct` | Usar a grafia “Pelé” |
| Its hint | Muda só esta escolha. Na lista, o nome continua “Pele”. |
| Confirmation: title | Salvar esta correção? |
| Confirmation: names | Nome salvo: / the name / Nome novo: / the name |
| Confirmation: reminder; buttons | As in today's dialog |
| `not_registered` | The text of `pick-from-list` |
| The other problems | As today |

"Nome corrigido" goes.

**Setup guide**, "Delete one wrong name": one sentence says that correcting a pick leaves the wrong
spelling in the list, where it can be picked until it is deleted this way.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `pick-correction`: the name is typed in a field with the saved name | Chosen from the list |
| `pick-correction`, default 3: no second confirmation | There is one |
| `pick-correction`, default 4: an unchanged name closes the dialog | It is marked, does nothing |
| `pick-correction`: messages for no letter and 80 characters | Only the second, to register |
| `pick-correction`: `name_taken` and `changed` put focus on the field | On "Voltar" |
| `live-draft-room`: the table of the correction dialog | The table above |
| `pick-from-list`: "Corrigir" stays free text | From the list |

## Out of scope
- `name-removal`: removing or fixing a registered name, the wrong spelling left behind included.
- `scoreboard`, built at the same time: points follow the pick, not its name. See the end.
- Changing a registered spelling through a correction; registering the names of old picks.
- Checking that the new name is the same person, or offering only similar names.
- Marking corrected names or telling the others, which `pick-correction` decided against.
- "Usar a grafia" for a new pick, or for a registered name other than the saved one.
- Merging the shell repeated in the other dialogs.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Tests of
stored records use the disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **Choose and confirm.** Caio's turn 1 is "Pelle"; "Pelle", "Pelé" and "Zico", Ana's pick, are
   registered. "Corrigir" opens the list with the search "Pelle" focused and selected, and no text
   field but that. With the search empty, "Pelle" says "Nome salvo", "Zico" says "Já escolhido", and
   pressing either does nothing. Pressing "Pelé" opens the confirmation with both names, and sends
   nothing yet; "Salvar correção" saves "Pelé" in turn 1, with focus on "Corrigir Pelé". "Voltar"
   and Escape, in either step, send nothing, with focus on "Corrigir"; opened again, the search has
   the saved name. Enter in the search does nothing.
2. **Another spelling.** With "Pele" picked and registered, typing "Pelé" shows the button and hint
   of the table; confirming saves "Pelé" in the pick, and the row in `famous_names` keeps its `name`
   and `updated_at`. "O’Neil" can become "O'Neil" the same way. From "Pelé", choosing "Pele" in the
   list brings it back. Each row of the table of what the text offers holds.
3. **Only registered names.** A request with "Gal", not registered, gets `not_registered` and saves
   nothing; one with "PELE", where "Pelé" is registered and not another's pick, saves "PELE". Steps
   1 to 8 come first: an unregistered name of another pick gets `name_taken`, a repeat of the saved
   name gets `null` even if it is not registered, and steps 1 to 8 make no query for names. If the
   names cannot be read, the answer is `failed`. An old pick with an unregistered name can be
   corrected to a registered one.
4. **Register the right one.** "Gal Costa", not registered, is registered with one press and shown
   in the confirmation; the wrong spelling stays in the list and can be picked. With the saved name
   not registered, its other spelling is offered to register. Each outcome of `repeated`, a failed
   registration, the shared hold and an answer after closing do as said above.
5. **Answers and live changes.** Each row of the answer table and of "What happens around the open
   dialog" holds, on a page whose updates are held. The confirmation never sends a `current` other
   than the name it shows. Late answers and the 10 seconds work as in `pick-correction`. Picking
   from the list works as before.
6. **Private and usable.** No answer holds an email, record `id` or `normalized_name`. Logs are
   those of "Edge cases". Automated accessibility tests pass on the list with each mark and with
   "Usar a grafia", and on the confirmation with each message. By hand: a correction by keyboard
   alone; at 360 px and 1280 px, with 80-character names without spaces, nothing overlaps or scrolls
   sideways and focus is always visible; and on a phone with the keyboard open, a name can still be
   reached and pressed.

**Existing tests.** The correction suites, the live suites that open its dialog and the shared
helpers were read; the captain, death and list suites were searched for corrections. None was run.
**14 tests in three files of `components/draft/` change what they assert**; line numbers are those
of today:

| File and lines | Why | What stays asserted |
| --- | --- | --- |
| `CorrectionDialog.test.tsx:73-90` | Criterion 1 | Enter chooses nothing; the button still saves |
| The same, `:128-137` | Criterion 1 | The saved name is never sent |
| The same, `:139-158` | Criteria 1, 4 | Nothing is sent; 81 characters has its message |
| The same, `:166-173` | Criterion 5 | A message goes when a correction is sent |
| `correctionFlows.test.tsx:43-44, 58, 61, 70` | Criterion 5 | Same, with the new name shown |
| `liveCorrection.test.tsx:61-63, 155-156` | Criterion 5 | The list follows; nothing is sent |
| The same, `:71, 111, 116, 264, 274` | Criterion 5 | Same, with the new name; focus on "Voltar" |

By file: `CorrectionDialog` 4, `correctionFlows` 3 and `liveCorrection` 7. **No assertion on the
server changes**, because it saves the text sent and accepts other spellings.

Setup only, with every assertion as it is:
- `testing/pickCorrection.harness.ts:39-48`: `correct` first registers the name, if it is valid, and
  switches browser right before the action, as `pick` does. This spares the `pickCorrection*`
  suites, `pickFromListRace`, `captainRace`, `deathRace`, `deathRecords`, `seasonLists` and the
  route's. Tests of `not_registered` call the action;
- `testing/correctionBoard.harness.tsx:85-108`: `field` is the search field, and `send` chooses the
  name from the list, then saves. Names are trimmed before they are registered in the stand-in;
- `testing/liveDraft.harness.tsx:226-260`: `correctionField` is the search field, and
  `openCorrection` with a second name chooses it, leaving the confirmation open. This spares
  `liveDroppedCorrection`, `liveAnnouncements`, `liveFocus` and `LiveDraft`;
- `CorrectionDialog.test.tsx:204-205`: chooses "Á" instead of typing it in the field;
- `correctionFlows.test.tsx:32` and `correctionPending.test.tsx:32, 151`: stand-in names;
- `correctionPending.test.tsx:54-56`: there is no form to submit, so these lines go;
- `app/pickCorrectionPage.test.tsx:62-67`: stand-in names, and a choice instead of typing;
- `app/pickCorrectionUnavailable.test.ts:13`: a stand-in for the names, with "Elis" registered.

The closest that must hold unedited, and what each asks of the code:
- `CorrectionDialog.test.tsx:55-71`: title, description and focus of the first dialog, with the
  saved name in the field;
- `correctionFlows.test.tsx:42, 69`: the message right before the buttons, and "Nome salvo:" right
  before the name;
- `correctionPending.test.tsx:99-129`: late messages, and focus only if lost;
- `correctionStyles.test.tsx`: the sheet keeps `.correct` and `.late`; the death's dialog uses it;
- `TurnCorrection.test.tsx`: the button, which works with no provider of picks around it;
- `lib/draft/planCorrection.test.ts`: it does not know of registered names; step 9 comes after it;
- `lib/names/searchNames.test.ts`, `PickNames.test.tsx`, `PickOffer.test.tsx`: what the correction
  adds is optional;
- `PickList`, `PickSearch`, `PickButton`, `pick*` and `livePick` tests: picking does not change;
- `ConfirmDialog.test.tsx` and the other confirmations: a message there is optional;
- `pickStyles.test.tsx:58-79`, `draftStyles.test.tsx:62-77`: no new focus rings.

## Edge cases
- **Another person chosen as a "correction"**: saved, as today. The list makes it easier than
  typing; the confirmation shows both names and the reminder, and the friends judge.
- **A name freed by a correction** can be picked at once, in any spelling. This is how "Pelle" comes
  back; but a pick changed from "Pele" to "Pelé" still blocks both.
- **An old pick whose name is not registered** stays as it is. Its list shows no "Nome salvo" mark,
  and may start with "Nenhum nome encontrado.".
- **A name deleted by hand** while the dialog is open: `not_registered`. Deleted after the check,
  the correction is saved, with its copy.
- **A correction that crosses the registration of its name**, sent by hand: `not_registered`, and it
  works when sent again. The list only offers names already saved.
- **Crossing corrections and picks**: the table of `pick-correction` stands. No lock is needed.
- **Two tabs, two spellings** of one pick: the second gets `changed`.
- **A page opened before the release** still has the text field. A registered name, in any spelling,
  is saved as typed; another is not saved. That page does not know `not_registered`: it may close
  the dialog with an empty message, or fail in another way (not verified). A reload fixes it.
- **Names that do not load**: the failure of `pick-from-list`, with "Tentar de novo". Nothing can be
  corrected until they come.
- **Text such as `<b>x</b>`** is shown as text, in both steps and in the new button.
- **JavaScript off**: "Corrigir" does nothing.
- **Logs**: those of `pick-correction` and, for the names, of `pick-from-list`. `not_registered`
  logs nothing; names that cannot be read during a correction give `draft_correction_failed`. Never
  a name, the search text or an email.
- **Rollback to the previous version**: the text field is back, and accepts any name again.
  Corrected picks and registered names stay.

## Open questions / assumptions
**Decided by the developer on 2026-12-26**: the split in three, with this slice last. Set aside in
that proposal: keeping free text, or removing the button.

**Approved by the developer with this Brief on 2026-12-26**, each on its default:
1. **A wrong accent or capital letter in a registered name.** Default: "Usar a grafia" changes that
   pick only. The board may then say "Pelé" while the list says "Pele", and the next pick of that
   name gets "Pele" again. Set aside: the correction also updates the registered spelling, which
   fixes it for everyone but lets one friend change the shared list, and ends the rule that the app
   never changes a registered name; or refusing and saying why, which leaves the typo for good.
2. **The wrong spelling stays in the list after a correction**, free to be picked by someone else.
   Default: accept it; the developer can delete it by hand, as the setup guide says. Set aside:
   building `name-removal` before the first real draft, so that any friend can remove it.
3. **A confirmation before saving**, with the old and the new name. Default: yes, since one wrong
   tap in a list is easier than a wrong typed name. Set aside: saving on the tap.

**Smaller defaults, awaiting confirmation with them:**

4. **The search starts with the saved name**, so a letter can be fixed in place and near spellings
   show first. Set aside: starting empty, with every name.
5. **"Voltar" in the confirmation returns to the page**, as for a pick. Set aside: to the list.
6. **The wording above.**

**The Quest Brief does not change**: criterion 7 still holds as written.

**Size**: six criteria, no table, route, screen or new `lib/` module: one pass.

**Files shared with `scoreboard`**, built at the same time and read here in its Brief only. Neither
needs the other, and either can merge first. The later one takes `main` in, reconciles and runs
every check again:

| File | What each changes | The later one |
| --- | --- | --- |
| `lib/messages/messages.ts` | Here `correction`, `pick`; there a new group | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section each | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Each its own entry | Keeps both |

Its criterion 5 corrects a name. If its test uses `correct` from the shared helper, it needs
nothing; if it calls the action itself, the name must be registered first.

For Artificer:
- Make the list's dialog take its title, what comes before the search, and what closing and choosing
  do, instead of reading them from the picking. The confirmation is `ConfirmDialog` with an optional
  message before its buttons. The dialog of `CorrectionDialog.tsx` then goes: one shell fewer.
- Keep one state for both steps, so that `Announcer` sees a dialog open throughout and an update
  ends either step the same way.
- The registering action and its hold are in `PickProvider`, inside `CorrectionProvider`: the
  dialogs are drawn within both.
- Check the name after `planCorrection` says to save, with `findName`, as `pickDraft` does. Unlike
  there, save the text sent.
- `useFollowedText` still serves the search, but `changed` belongs to the confirmation now.
- Add `not_registered` to `CorrectionResult`, to the answers that keep the dialog open, and to
  `correct` in `useLiveActions.ts`.

Owed to `docs/architecture.md` (Loremaster): "Draft integrity" (a correction needs a registered
name, in any spelling with the same `normalized_name`), and what earlier Briefs list at their ends.
