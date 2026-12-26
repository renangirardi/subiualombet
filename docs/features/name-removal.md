# Name removal

## Context
The draft of `docs/quest-brief.md` takes its names from a list the friends fill by hand, and a wrong
name can only leave it through Neon's SQL editor. This feature lets a friend remove it on `/names`.
It touches `app/`, `components/names/`, `components/art/`, `lib/db/`, `lib/messages/`, `testing/`,
`docs/setup-guide.md`. No migration, route or dependency.

## Scope
**On `/names`**, any signed-in friend can:
1. type part of a name in a new search field, which filters the list;
2. press "Remover" beside the wrong name;
3. confirm, or go back. Going back, or Escape, removes nothing.

The name leaves the list of the four for good. The only way back is to register it again. A
misspelled name is fixed by removing it and registering the right one, on the same page.

**The search** goes between the reload note and the names. It follows "The search" of
`pick-from-list`: each word on its own, ignoring case and accents.
- **"Remover" is there only while there is a search**, beside each name found. With no search the
  page is the plain list of today: 1,000 names bring no buttons to hit by accident or to tab
  through. A hint tied to the field says so.
- Below the field, a line counts the names found. It has the role `status`, as has the result of a
  removal, in the same element. With no search it is empty, because the heading has the count.
- The search text is kept after a removal, so that several wrong names can go one after another.
- With no name registered there is no search.

**Picked names.** A removal does not look at drafts and always goes through. A pick keeps its own
copy, so no draft, captain, death or point changes, in any year. The confirmation always says so.
For later corrections of that pick, `correction-from-list` already has the rules: a correction needs
a registered name, so the right spelling is registered first, from the dialog itself. This also
binds later features, `unlisted-death` included: a record that uses a registered name keeps its own
copy and never refers to the row in `famous_names`.

**The request** is a server action with one value, `name`: the spelling on the screen. The server
decides in this sequence:
1. Not signed in, or no longer listed: `signed_out`, removing nothing; the page then goes to `/`.
2. Malformed: `name` missing, repeated, not text, empty or over 80 characters (Unicode code points);
   or no form at all: `failed`.
3. Delete the row whose `name` is exactly this text, in one statement: `null`, also when there is
   none, because someone removed it before.
4. The database fails: `failed`.

The exact spelling, not `normalized_name`, is the identity. So an old page that shows "Pele" never
removes the "Pelé" registered in its place. The same spelling registered again is removed, since it
is what the friend saw. The answer holds only `problem`.

| Answer | Dialog | Message | Focus |
| --- | --- | --- | --- |
| `null` | Closes; the page arrives as it is now | `status`, below the search | Search field |
| `null`, and no name is left | The same | The same place | Level 1 heading |
| `failed`, or the call never arrives | Closes | `alert`, right below that name | Its "Remover" |
| `signed_out` | The browser goes to `/` | | |

- If the name of a `failed` is no longer among those shown, the message goes below the search and
  the focus to the search field.
- A message goes when the search text changes, when "Remover" or "Cadastrar" is pressed, or on a
  reload.
- "Voltar" and Escape put the focus back on that "Remover".
- The confirmation is `ConfirmDialog`: focus starts on "Voltar". A removal is sent once, and the
  dialog holds for 10 seconds while it is on its way. After that it can be closed. A late answer
  then shows as above, and moves the focus only if it was lost.
- **Decided by the developer on 2026-12-26:** when the page that a registration brings no longer has
  the focused "Remover", because another friend removed that name, the focus goes to the search
  field, or to the level 1 heading if no name is left.
- **One request at a time.** While a removal or a registration is on its way, "Cadastrar" and every
  "Remover" do nothing, and look so.

**Other screens** find out as they do for a new name: `/names` on a reload, and the list of a pick
or correction when it is opened again. Nobody is told who removed a name.

**What happens to a name removed while someone uses it.** Nothing here is new; a removal by hand
already does it:

| The other friend | What happens |
| --- | --- |
| Has it in an open list, and picks it or corrects to it | `not_registered`, nothing saved |
| Sent it, and the server had already checked it | It is saved, with its copy |
| Removes it too | `null`, with the same message |
| Registers it after the removal | It is added, as a new name |

**Interface text**, in `lib/messages/`; names and numbers are examples:

| Where | Text |
| --- | --- |
| Search label | Buscar um nome |
| Search hint | Para remover um nome, busque por ele. |
| Count | Nenhum nome encontrado. / 1 nome encontrado. / 3 nomes encontrados. |
| Button, with a new icon `remove`; its accessible name | Remover; Remover Pelle |
| Confirmation, title | Remover este nome da lista? |
| In it, first the name, then | Ele sai da lista dos quatro. As escolhas já feitas não mudam. |
| Its buttons | Sim, remover / Voltar |
| Removed | Nome removido: Pelle. |
| `failed` | Não foi possível remover o nome. Tente novamente. |
| Reload note, new text | Para ver o que os outros cadastraram ou removeram, recarregue a página. |
| Hint to register, second sentence | Confira antes: para corrigir, só removendo e cadastrando. |
| Hint in the draft's list | Confira a grafia. Para remover um nome, abra “Nomes de famosos”. |

**Setup guide**: "Delete one wrong name" becomes "Remove a wrong name", with the steps on `/names`.
The SQL statement and its warnings go. It keeps that a correction leaves the wrong spelling in the
list until it is removed, and that picks never change.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `name-register`: the app never changes or deletes a name | It never changes one; it can delete |
| `name-register`: the list has no search; both hints and the reload note | As above |
| `name-register`, default 2: no removing in the app | There is |
| `pick-from-list`: the hint to register | As above |
| `correction-from-list`: the wrong spelling left behind is deleted by hand | On `/names` |

## Out of scope
- `unlisted-death`, built at the same time: deaths of people in no list. See the end.
- Changing a registered spelling in place; "remove and register" covers it.
- Removing many at once, or undoing a whole paste.
- An undo, a history of removed names, or showing who removed one.
- Removing from the draft page, or a mark on `/names` for names already picked.
- `/names`, or an open list, updating by itself.
- Changing or deleting a pick.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. "Pelle",
"Pelé" and "Zico" are registered. Tests of stored records use the disposable Postgres. "By hand"
results go in `docs/accessibility.md`.

1. **Find it.** With no search, `/names` lists the three names and has no "Remover". "PEL" shows
   "Pelle" and "Pelé", each with its button, and "2 nomes encontrados."; "xyz" shows none and
   "Nenhum nome encontrado."; only spaces count as no search. With no name registered there is no
   search field.
2. **Remove it.** Bia presses "Remover" beside "Pelle", which Ana registered: the confirmation shows
   the name and sends nothing yet. "Voltar" and Escape send nothing. "Sim, remover" deletes that row
   and no other. Without a reload the name is gone, the heading counts 2, the search still says
   "PEL", and the message is there. Ana sees it gone on her next load, and so does the next opening
   of the draft's list. "Pelle" can be registered again. Removing the last name leaves the empty
   sentence, with the message.
3. **Picks do not change.** With "Pelle" as Caio's turn 1, its removal leaves every pick, captain
   and death row as it was. Caio can then register "Pelé" anew, if it was removed too, and
   correct his pick to it. A pick of a removed name gets `not_registered`, and so does a
   correction to it.
4. **Refusals and crossing requests.** Each case of steps 1 and 2 removes nothing and gives its
   answer. With only "Pelé" stored, a request with "Pele", "PELÉ" or " Pelé " gets `null` and
   removes nothing. Two removals of "Pelle" at once both get `null`. When Bia registers
   "Pelle" while Ana's removal of it is not committed, Bia gets `added: 1` and the name is stored.
   Tests hold the first transaction open until the second waits on it.
5. **On the screen.** Each row of the answer table holds, with its message and focus, and so do the
   rules below it: the 10 seconds, a late answer, a changed search, a message that goes, and one
   request at a time in both directions.
6. **Private and usable.** What the server sends for `/names`, and every answer, holds no email,
   record `id` or `normalized_name`. Logs are those of "Edge cases". Both hints have their new text.
   Automated accessibility tests pass on the page with results, with none, with each message, and on
   the confirmation. By hand: a removal by keyboard alone; at 360 px and 1280 px, with an
   80-character name without spaces, nothing overlaps or scrolls sideways, and focus is always
   visible; on a phone with 1,000 names, each key filters with no noticeable wait; and a screen
   reader says the count, which name each "Remover" is for, and the result.

**Existing tests.** The tests of `/names` and its harness were read; the draft's suites were
searched for the hint. None was run. **9 tests in two files change what they assert**, all for new
wording:

| File and lines | Why | What stays asserted |
| --- | --- | --- |
| `components/names/NameRegister.test.tsx:15-16`, for `:93, 112` | Criterion 6 | The hint's tie |
| The same, `:17`, for `:60, 74` | "Interface text" | The note's place, or its absence |
| `testing/pickRegister.harness.ts:29-30`, for `PickSearch.test.tsx:51` | Criterion 6 | The tie |

By file: `NameRegister` 8 and `PickSearch` 1. Line 60 asserts an absence, so with the old text it
would pass for nothing.

Setup only, with every assertion as it is: `NameRegister.test.tsx:22` gives the new action, and
`:34, 70, 110, 122` read the form's `status`, because the page now has two.

The closest that must hold unedited, and what each asks of the code:
- `testing/names.harness.ts:37-38` and `app/namesAccess.db.test.ts:114, 134`: with no search, each
  name is a bare `<li>`, with no attribute or child;
- `app/namesPrivacy.db.test.ts:76`: the page still passes `names` as plain text;
- `NameRegister.test.tsx:26`: one `textbox`, so the search is an `input` of type `search`;
- `components/names/AddNames.test.tsx`, `AddNames.screen.test.tsx`: `AddNames` works with `action`
  alone, so what it shares with the removal is optional;
- `components/names/nameStyles.test.tsx:58-84`: one focus ring in that sheet, so the search reuses
  `.input` and the button `.secondary`; and no `overflow`;
- `app/pickFromListRace.db.test.ts:53-67`: a name deleted after the check;
- `components/draft/ConfirmDialog.test.tsx`: the dialog does not change;
- `components/art/iconEntryPoint.test.tsx:194-223`: `remove` used as a literal in a `.tsx`;
- the tests in `lib/db/` that read the setup guide look only for statements on seasons, players and
  picks.

## Edge cases
- **A lost answer**: `failed` shows although the name may be gone. Pressing again gets `null`.
- **An old page, or another tab**: it may show a name already removed (`null`), or lack a new one.
- **A bad paste** with many wrong names: they go one by one. Searching what they share, such as
  "1.", brings them together.
- **A name removed by mistake**, during a draft too: the message has its spelling, to register it
  again. The friend on turn can also register it from the draft page.
- **The list is emptied during a draft**: the turn waits, and the draft's list offers to register.
- **The names cannot be read right after a removal**: the unavailable view takes the place of the
  message, as decided for `name-register`.
- **Text such as `<b>x</b>`** is shown as text, in the dialog, message and accessible name too.
- **A friend removed from `ALLOWED_EMAILS`** is sent to `/` and removes nothing.
- **JavaScript off**: the list can be read; the search does nothing.
- **Logs**: `names_removed` (info), with the friend's `id` and `removed` (1, or 0 when it was
  already gone); `names_remove_refused` (warning), with the friend's `id` and the reason
  `bad_request`; `names_remove_failed` (error), with the error code and the friend's `id` when
  known. Never a name, the search text or an email. `signed_out` logs nothing. So the logs tell who
  removed something and when, but not which name.
- **Rollback to the previous version**: the search and buttons go; removed names stay removed.

## Open questions / assumptions
**Decided by the developer on 2026-12-26**: to build this now, in parallel with `unlisted-death`,
and publish both together.

**Approved by the developer with this Brief on 2026-12-26**, each on its default:
1. **Any friend can remove any name**, as any can register, and the others are not told who did it.
   Set aside: only who registered it, which is not stored; or showing the author.
2. **A picked name can be removed, with no special warning.** The most common wrong name is the one
   a correction leaves behind, and the pick keeps its copy. Set aside: refusing while the name is in
   the current draft; or a warning, which needs one more query.
3. **One name at a time.** Each costs three presses. Set aside: marking several, or undoing a paste,
   either of which would be a feature of its own.
4. **Removed for good; registering again is the undo.** Set aside: hiding the row with a mark, which
   needs a migration and a rule for registering the same name again.
5. **No fixing in place.** Set aside: a "Corrigir" on each name, with rules for a spelling that
   matches another name.
6. **"Remover" shows only while searching.** Set aside: a button on all names, always there.

**Smaller defaults:**

7. **A name is identified by its exact spelling.** Set aside: also sending when it was registered,
   to spare one registered again with the same spelling. That would send a date for every name.
8. **`/names` does not update by itself.** Set aside: polling it.
9. **After a removal the focus goes to the search**, which may open a phone's keyboard, as in the
   draft's list. Set aside: focus on the heading.
10. **The wording above.**

**The Quest Brief does not change.**

**Size**: six criteria, no table, route, screen or new `lib/` module: one pass, with no split.

**Files shared with `unlisted-death`**, built at the same time. Its Brief was not available here, so
its side is a guess. Neither should need the other, and either can merge first. The later one takes
`main` in, reconciles and runs every check again:

| File | What changes here | The later one |
| --- | --- | --- |
| `lib/messages/messages.ts` | The group `names`, and one hint in `pick.list` | Keeps both |
| `components/art/Icon.tsx` | `remove`, if the other adds an icon too | Keeps both, in order |
| `docs/setup-guide.md` | "Delete one wrong name" | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Its own entry | Keeps both |

If `unlisted-death` offers registered names, the rule of "Picked names" applies to it.

For Artificer:
- `useConfirmedAction` closes on every answer, which serves here, and gives the late answer's focus.
- Reuse `indexNames`, `searchWords` and `searchNames`, and the count of `messages.pick.list.found`.
  Consider `useDeferredValue`, as in `PickSearch`.
- The `status` element is on the page from the start and is the same one when the last name goes, or
  its text may not be read out.
- Catch a call that never arrives, as `useAddNames` does. Call `revalidatePath("/names")` after
  `null` only.
- The app declares no `color-scheme`, so the clear button that browsers draw in a `search` field may
  be dark on dark. Check it by hand, and set the scheme for this field only.
- The comment of `FamousName` in `prisma/schema.prisma` says the app never deletes a name. CI
  refuses a change to that file without a migration, so `unlisted-death`, which has one, updates it.

For Sentinel: `holdEach("AFTER", "DELETE ON famous_names")` holds a removal, and `releaseHolds`
already clears that table. That a crossing registration waits and is then added is how Postgres
should behave; it was not run here.

Owed to `docs/architecture.md` (Loremaster): the table `famous_names` with its deletion policy, the
server action, and what earlier Briefs list at their ends.
