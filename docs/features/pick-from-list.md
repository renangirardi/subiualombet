# Pick from a list

## Context
The friends asked to choose their picks from a list with a search, instead of typing them. This
second of three slices puts the list of `name-register` in the draft of `docs/quest-brief.md`. It
touches `app/`, `app/api/`, `components/draft/`, `components/names/` (one test), `lib/contracts/`,
`lib/db/`, `lib/draft/`, `lib/messages/`, `lib/names/`, `testing/` and `docs/setup-guide.md`. No
migration and no new dependency.

## Scope
**On `/seasons/[year]/draft`**, the friend on turn has a button, "Escolher um nome", where the text
field was. It opens a dialog with a search and every registered name. The friend can:
1. type part of a name, which filters the list;
2. press a name. The list closes and the confirmation of `draft-picks` opens, as today;
3. if the name is missing, register it right there, which also opens the confirmation;
4. leave with "Voltar" or Escape. Nothing is saved and the turn is kept.

**The dialog**, from top to bottom: title, "Voltar", search field, status line, registering, names.
- It is a native modal, like the confirmations. Focus goes to the search field, with any text in it
  selected, so that typing replaces it. On closing without a choice, it goes back to the button.
- Only the names scroll. The rest stays in view, also at 360 px.
- The names are a plain list of buttons in the order of `/names`, reached with Tab. There are no
  arrow keys. Enter in the search chooses nothing. The field is of type `text`, so that Escape
  always closes the dialog, instead of first clearing the search.
- A name already picked in this draft, by the rule of "The record" in `draft-picks`, stays in its
  place with "Já escolhido" after it. It can have focus, but pressing it does nothing.
- **The search text** is kept while the same turn of the same draft is this friend's, as the typed
  text was: after "Voltar" in either dialog, and after `name_taken`, `not_registered` or `failed`.

**The search** looks at each word of the text on its own: a name shows when it has every word, in
any part of it and in any order. Text and names are put through `normalizePickName`, so case, accents
and the kind of apostrophe or hyphen are ignored. The text first loses invisible characters and
extra spaces, as a name does. With nothing left, every name shows. With "Elis Regina", "Pelé" and
"Zé da Silva" registered, "SILVA", " ze  da", "ze silva" and "silva ze" find only the last, "el"
finds the first two, and "ze regina" finds none.

**The status line** counts the names shown, picked ones included. It has the role `status`, so
each new count is read out.

**How the names arrive**: `GET /api/names`, asked each time the dialog opens. So a name registered
by another friend shows when the list is opened again, not before. Every answer has `no-store`.

| Step | Case | Status and body |
| --- | --- | --- |
| 1 | The friend's record cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 1 | Not signed in, or no longer listed | 401, `{ "error": "NOT_SIGNED_IN" }`, no query for names |
| 2 | The names cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 3 | Otherwise | 200, `{ "names": ["Elis Regina", "Pelé"] }`, in the order of `/names` |

- **While waiting**, the status line says so. The search field already works.
- **Failure** is no network, 10 seconds with no answer, any other status, or another body. A message
  and "Tentar de novo" take the place of the names. Pressing it asks again, with focus on the search
  field. Nothing is asked again by itself.
- **401** sends the browser to `/`, as polling does. Closing the dialog abandons the request.

**Registering from the search.** Once the names are there, the text decides what shows with them:

| The text, once cleaned | What shows |
| --- | --- |
| Is empty, or has no letter or number | Nothing |
| Is a registered name, in any case or accents | Nothing: the name is in the list |
| Has more than 80 characters | The message of `draft-picks` |
| Is not registered, but is picked in this draft | The message of `name_taken` |
| Any other, also when longer names contain it | The button to register it, with its hint |

**Where the button shows** (the developer's choice at the Artificer Checkpoint, 2026-12-26). When the
search finds no name, it is above the names' place, with the main button look. When it finds any, the
button and its hint come after the last name, scrolling with them, with the secondary look: someone
who typed part of a name sees the names first. The messages of the table stay above the names.

The button sends the cleaned text to the server action of `name-register`, as its only line. The
rules, limits and logs there do not change: a comma is part of the name. The answer:

| Answer | What happens |
| --- | --- |
| `added` is 1 | The list closes and the confirmation opens with this name |
| It is in `repeated`: someone registered it meanwhile | The names are asked for again; see below |
| `failed`, any other, or the call never arrives | A message by the button, which keeps the focus |
| `signed_out` | The browser goes to `/` |

- After `repeated`, the confirmation opens with the spelling registered. If that name was picked
  meanwhile, the list stays, with it marked. If the names cannot be read, the failure above shows.
- While the request is on its way, the text is read-only and only "Voltar" and Escape work, for up
  to 10 seconds, also in a list opened again meanwhile. An answer that arrives after the dialog
  closed opens nothing. The name stays registered either way, also if the friend then goes back from
  the confirmation.

**The server** accepts only registered names. The request of a pick still has four values, and
`problem` gains `not_registered`. Steps 1 to 8 of "The request" in `draft-picks` stand, in that
order. Then:
- 9. No registered name has the same `normalized_name`: `not_registered`, saving nothing.
- 10. Save **the registered spelling**. If the database refuses, decide again as step 9 there says.

So a retry of a saved pick is still `null`, and a name already picked is `name_taken`, whether or
not it is registered. "The same `name`" in step 5 still compares the text sent, so a retry in
another spelling than the one saved gets `turn_over`; see "Edge cases". The pick keeps its own copy
of the name and refers to no registered name. Saved picks do not change.

| `problem` | Message | Focus |
| --- | --- | --- |
| `not_registered` | Right before "Escolher um nome"; the page arrives as it is now | That button |
| `name_taken` | As today, in the same place | That button, as there is no field |
| The others | As today | As today |

**What happens around the open list.** While it is this friend's turn, nobody else can pick. So only
a correction changes the names picked. The page keeps polling:

| Event | The list | Message | Focus |
| --- | --- | --- | --- |
| A correction takes or frees a name, even the focused | Stays; the mark changes | None | Stays |
| This turn gets a pick, from another device, the 20th included | Closes | `turn_over` | Turn line |
| The draft is undone, with no newer one | Closes | None | Level 1 heading |
| The draft is replaced | Closes | `undone` | Turn line |
| Another friend signs in on this browser, not on turn | Closes | None | Turn line |
| A notice, disconnected or paused | Stays | As in `live-draft-room` | Stays |
| The session is lost | The browser goes to `/` | | |

Messages go where `draft-picks` puts them, and leave by the rule of `live-draft-room`. That Brief's
rules for open dialogs hold too: nothing is announced under the list, and one sentence tells the
difference once no dialog is open. The confirmation still never closes by itself.

**Interface text**, in `lib/messages/`; names and numbers are examples:

| Where | Text |
| --- | --- |
| Button on the page, with the icon `pick` | Escolher um nome |
| Dialog title; way out; search label | Escolha um nome; Voltar; Buscar um nome |
| Status: waiting | Carregando os nomes… |
| Status: no search | 1 nome / 312 nomes |
| Status: search | Nenhum nome encontrado. / 1 nome encontrado. / 3 nomes encontrados. |
| Status: nothing registered | Ainda não há nomes cadastrados. Escreva um nome para cadastrar. |
| Mark | Já escolhido |
| Names not loaded; button, icon `resume` | Não foi possível carregar os nomes.; Tentar de novo |
| Register, with the icon `add` | Cadastrar e escolher “Pelé” |
| Its hint | Confira a grafia: ainda não dá para corrigir nem remover um nome da lista. |
| Registering failed | Não foi possível cadastrar o nome. Tente novamente. |
| `not_registered` | Este nome não está na lista. Escolha outro ou cadastre este. |
| Introduction of `/names` | Uma lista dos quatro. É dela que saem os nomes do draft. |

Numbers from 1,000 are written as "1.000". The confirmation keeps its text.

**Setup guide**, "The names of famous people": one sentence says that a draft accepts only
registered names, so the list goes in before it, and that a missing one can be registered during
one's turn.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-picks`: a name is typed, and the cleaned text is saved | Chosen; registered spelling |
| `draft-picks`: the page checks for a letter and 80 characters before asking | Only to register |
| `draft-picks`: `name_taken` puts focus on the field | On "Escolher um nome" |
| `draft-picks`, `live-draft-room`, `pick-correction`: the pick field's text | The search text |
| `name-register`: picks are still typed, and `/names` says so | From the list |
| `name-register`: names are added on `/names` | Also from the draft page |

## Out of scope
- `correction-from-list`: "Corrigir" stays free text, and its server rules do not change. So until
  then a pick can still end up with a name that is not registered, or another person's. And a
  registered name whose pick was corrected to a different spelling is free in the list again.
- `name-removal`: removing or fixing a registered name.
- `death-record`, built at the same time: see "Files shared" at the end.
- A list that updates while open; arrow keys; Enter to choose the only result; nicknames or typing
  mistakes in the search.
- Changing saved picks, or registering the names of past ones.
- A search on `/names`; showing who registered a name; photos and categories.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Tests of
stored records use the disposable Postgres. "By hand" results go in `docs/accessibility.md`.

1. **Search and choose.** On his turn Caio has "Escolher um nome" and no text field; the others have
   neither. The dialog shows every registered name in the order of `/names`, and the examples of
   "The search" and each count hold. Pressing "Pelé" opens the confirmation and sends nothing yet;
   confirming saves "Pelé" in his turn. "Voltar" and Escape, in either dialog, save nothing, with
   focus on the button and the search text there on reopening. With "Pelé" picked, it says "Já
   escolhido" and pressing it opens nothing.
2. **Only registered names.** With "Pelé" registered, a request with "  PELE " saves "Pelé". One
   with "Gal" gets `not_registered`: nothing is saved, the turn is kept, and message and focus are
   those of the table. A name picked and not registered gets `name_taken`; steps 1 to 7 come before
   both, and steps 1 and 2 make no query for names. A retry gets `null` even if the name was deleted
   from the list. If the names cannot be read, the pick gets `failed`. The 20 turns work as before.
3. **The names arrive, or not.** Each row of the route's table gives its status, body and
   `no-store`. Each opening asks once: a name Bia registers shows to Caio on his next opening. Each
   kind of failure shows the message, at 10 seconds and not before for no answer; "Tentar de novo"
   then brings the names. A 401 leads to `/`. With nothing registered the sentence shows, and a name
   can be registered.
4. **Register and choose.** Each row of both tables of "Registering from the search" holds. "Gal
   Costa", not registered, is registered with one press and shown in the confirmation; confirming
   saves it, and after "Voltar" the list has it. When Bia registers "Pelé" after Caio opened the
   list and he registers "PELE", one row exists and his confirmation shows "Pelé". A second press
   while one is on its way sends nothing for 10 seconds, also after closing and reopening the list;
   after that, only the last one sent counts. An answer after the dialog closed opens nothing.
5. **Around the open list.** Each row of "What happens around the open list" holds, on a page whose
   updates are held. Focus on a name survives a correction that takes it. Nothing is announced while
   the list is open. No update calls for a scroll.
6. **Private and usable.** No answer of the route, and nothing the draft page receives, holds an
   email, record `id` or `normalized_name`. Logs are those of "Edge cases". `/names` has its new
   introduction. Automated accessibility tests pass on the button with each message, and on the
   dialog waiting, failed, empty, with names, with none found, and with the button to register. By
   hand: by keyboard alone, a pick from the list and one registered; at 360 px and 1280 px, with an
   80-character name without spaces, nothing overlaps or scrolls sideways and focus is always
   visible; on a phone with 1,000 names, each key filters with no noticeable wait, and the last name
   can be reached with the keyboard open; and a screen reader says the count.

**Existing tests.** The tests that type into the pick field, and those that save a pick through the
action, were read; the correction, privacy and `/` suites were partly only searched. None was run.
**22 tests in six files change what they assert**; line numbers are those of `main` today:

| File and lines | Why | What stays asserted |
| --- | --- | --- |
| `components/draft/PickField.test.tsx:61-72, 111-121, 144-163` | Criteria 1, 4 | See below |
| The same, `:92, 128, 218, 222` | Criterion 1 | The text is kept, in the search; nothing opens |
| `components/draft/PickProvider.test.tsx:80, 94, 140, 150, 155-160` | Criterion 1 | Same, search |
| The same, `:81` | Criterion 2 | The message; focus on the button |
| `components/draft/livePick.test.tsx:85, 103-115, 117-128, 133` | Criteria 1, 5 | Same, search |
| The same, `:87, 135` and `LiveNotice.test.tsx:104` | Criterion 1 | The button, by its new text |
| `components/draft/livePick.test.tsx:165-171` | Criterion 2 | The same rule, for `not_registered` |
| `components/draft/CorrectionDialog.test.tsx:204` | Criterion 1 | The search text is kept |
| `components/names/NameRegister.test.tsx:15` | Criterion 6 | The new sentence, in 3 tests |

By file: `PickField` 7, `PickProvider` 5, `livePick` 5, `NameRegister` 3, `LiveNotice` 1 and
`CorrectionDialog` 1. In `PickField`, four tests lose their subject, the typed text: 81 characters
moves to registering, Enter becomes "chooses nothing", and an empty field or "..." has no message.

A button's `value` is always "", so `value` toBe "" on it would pass for nothing: read the search
field instead.

Setup only, with every assertion as it is:
- `testing/draftPick.harness.ts:57-65`: `pick` first stores the name in `famous_names`, if it is
  valid and not there, and switches browser right before the action. This spares the suites that
  save through it: `draftPicks`, `draftPickRace`, `draftPickRefusals`, `draftPickPrivacy`,
  `pickCorrection*`, `namesAccess` and the route's. Tests of `not_registered` call the action;
- `testing/liveDraft.harness.tsx:74-95, 208-230`: `/api/names` is answered apart from `requests`,
  `pickField` gives the button, and `choose` opens the list, searches and presses. This spares
  `liveFocus`, `liveAnnouncements` and most of `livePick` and `LiveDraft`;
- `components/draft/LiveDraft.test.tsx:150`: it types in the field, so the line goes;
- `components/draft/PickField.test.tsx:19-37`, `PickProvider.test.tsx:24-26, 52-59`,
  `CorrectionDialog.test.tsx:188-194`: helpers that choose from a list. They now wait for the names,
  so their callers gain an `await`;
- `components/draft/pickBoard.test.tsx:49`: looks for the button;
- `app/draftPickUnavailable.test.ts:13`: a stand-in for the names, with "Elis" registered;
- `testing/correctionBoard.harness.tsx:67`: only if `PickProvider` needs a new prop.

The closest that must hold unedited, and what each asks of the code:
- `testing/draftPick.harness.ts:114`: the button keeps the id `draft-pick-name`;
- `lib/draft/planPick.test.ts`: `planPick` does not know of registered names; step 9 comes after it;
- `app/draftPickRefusals.db.test.ts:262-271`: other letters in a used turn are still `turn_over`;
- `app/draftPicks.db.test.ts:115-154`: a name taken in other letters is `name_taken`;
- `components/draft/PickProvider.test.tsx:139, 162-172`: the message right before the button, and
  gone when it is pressed;
- `components/draft/PickField.test.tsx:173-181`: the check mark on both buttons;
- `components/draft/DraftBoard.test.tsx:130-135`: no button or field for who is not on turn;
- `components/draft/liveAnnouncements.test.tsx:193-200` and `testing/liveDraft.harness.tsx:246-247`:
  one `status` element on the page with no dialog open. The list's own is not a `<p>`;
- `components/draft/pickStyles.test.tsx:58-79` and `draftStyles.test.tsx:62-77`: the lists of focus
  rings, so the names in the list are styled in a new sheet, with the same checks;
- `app/draftBoardAccess.db.test.ts:91-96`: loading the page makes no new query and logs nothing;
- `components/art/iconEntryPoint.test.tsx:194-223`: icons used as literals.

## Edge cases
- **Registering and picking at once.** A pick sees only names already saved, so one that crosses the
  registration of its name gets `not_registered`, and works when sent again. No lock is needed.
- **Two friends register the same name at once**: `name-register` settles it, with one row.
- **A name deleted by hand** while the list is open: choosing it gets `not_registered`. Deleted
  after the check, the pick is saved and keeps its copy. Registered again in other letters, the
  board shows the newer spelling.
- **Pasted line breaks** in the search are dropped by the browser, joining the lines. Several names
  at once go in `/names`.
- **A page opened before the release** still has the text field. Its request follows the new rules:
  "pele" saves "Pelé", and a name not registered is not saved. That page does not know
  `not_registered`, so it may show an empty message or `failed`, or reload by itself (not verified
  here). The turn is kept, and a reload brings the list. If the answer to "pele" is lost and that
  page sends it again, it gets `turn_over`, which is true: the turn has "Pelé". The list sends the
  spelling it was given, so this happens to it only if the name was registered again in other
  letters meanwhile.
- **A lost answer to registering**: the message shows, and sending again gets `repeated`.
- **The same friend on two devices**: a pick made on one closes the list on the other.
- **Text such as `<b>x</b>`** is shown as text, in the list, the button and its accessible name.
- **A query string on `/api/names`** is ignored. Only `GET` is offered.
- **JavaScript off**: the board can be read; the button does nothing.
- **Logs**: the route logs what `/names` logs, `friend_record_failed` or `names_read_failed`, once
  per request, and nothing for 200 or 401. Registering logs as in `name-register`. `not_registered`
  logs nothing, as `name_taken`; names that cannot be read during a pick give `draft_pick_failed`.
  Never a name, the search text, a friend's name or an email.
- **Rollback to the previous version**: the text field is back and any name is accepted again. Picks
  and registered names stay. A list open at that moment cannot load, and a reload fixes the page.

## Open questions / assumptions
**Decided by the developer on 2026-12-26**: the split in three, this slice second.

**Herald's defaults, approved by the developer with this Brief on 2026-12-26:**
1. **A missing name is registered from the search**, before the confirmation. So going back leaves
   the name in the list. Set aside: registering it only when the pick is confirmed, in one request.
2. **Picked names stay in the list, marked.** Set aside: hiding them.
3. **New names show on the next opening.** Set aside: updating the open list.
4. **The server refuses a name not registered, and saves the registered spelling.** Set aside: a
   list that only suggests.
5. **"Corrigir" stays free text until `correction-from-list`.** Recommended: publish the two
   together, after the initial list is in, and not in the middle of a draft.

**New in this Brief, approved likewise:**

6. **The search has the focus on opening**, so a phone shows its keyboard over part of the list. Set
   aside: focus on the title on phones, which shows more names but asks for one more tap to search.
7. **"Voltar" in the confirmation returns to the page**, as today, with the search text kept. Set
   aside: returning to the open list.
8. **When the turn passes, the list closes** with the message a late pick would get. Set aside:
   keeping it open, as the confirmation, though nothing in it could be saved.
9. **The search finds each word on its own**, chosen by the developer at the Checkpoint. Set aside:
   the text as written, where "ze silva" does not find "Zé da Silva".
10. **The wording above.**

**The Quest Brief changes in two places**, approved with this Brief: in "Scope", "Names are typed by
hand" becomes "Names are chosen from a list the friends fill by hand"; in criterion 5, "shows the
typed name" becomes "shows the chosen name".

**Size**: six criteria, no table, one route, one dialog, one new file in `lib/names/`: one pass, at
its upper limit because of the tests. Registering from the search could ship on its own. Herald
keeps it here: without it, a missing name would send the friend to `/names` in the middle of the
turn.

**Files shared with `death-record`**, built at the same time. Neither needs the other, and either
can merge first. The later one takes `main` in, reconciles and runs every check again:

| File | What each changes | The later one |
| --- | --- | --- |
| `lib/messages/messages.ts` | Here `pick` and `names`; there a new group `death` | Keeps both |
| `lib/draft/draftState.ts` | Here one more `problem`; there maybe its own types | Keeps both |
| `docs/setup-guide.md` | Here the section on names; there "Repeat a test draft" | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section each | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Each its own entry | Keeps both |

Both add files to `components/draft/` and reuse `useModal`, `ConfirmDialog` and `.input` without
changing them. This feature adds no icon and no migration, and does not touch `heldRequests.ts`.

For Artificer:
- Ask for the names with `fetch`, not a server action: Next.js sends actions one at a time. Check
  the answer with a schema in `lib/contracts/`. Reuse `readNames` and `readFriend`.
- Put `duringCall` around the registering action too, since its answer may bring a page.
- The announcer counts an open list as an open dialog. Between the list and the confirmation there
  is no moment without a dialog, or a sentence would be read out.
- Normalize the names once per answer, not at each key. Filter and match in one pure function in
  `lib/names/`. Consider `useDeferredValue` and `content-visibility` before anything heavier.
- Use `aria-disabled`, not `disabled`, or a focused name would lose focus when it is picked.
- `components/names/` imports `components/draft/`, so the dialog goes in the latter.
- Look a name up by its unique `normalized_name`, in `lib/db/names.ts`.

For Sentinel: criterion 4's crossing case holds in sequence, with the list opened before Bia's name
is saved. jsdom has no layout or on-screen keyboard; those are by hand.

Owed to `docs/architecture.md` (Loremaster): "API" (`GET /api/names`, and `not_registered`), "Draft
integrity" (a pick needs a registered name, with no foreign key), and what earlier Briefs list at
their ends.
