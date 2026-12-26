# Name register

## Context
The friends want to choose their picks from a list instead of typing them. This first of three
slices creates that list and the page to fill it; picks do not use it yet. It serves the draft of
`docs/quest-brief.md` and stays inside the four's private app. It touches `app/`,
`components/names/` (new), `components/art/`, `lib/names/` (new), `lib/db/`, `lib/messages/`,
`prisma/` (one migration), `testing/` and `docs/setup-guide.md`.

## Scope
**On `/names`**, a signed-in friend sees every registered name and can add one or many, one per
line. The four see the same list and have the same rights.

**The way in** is a link on `/`, "Nomes de famosos", for a signed-in friend, whatever the state of
the draft. It comes after the draft section and before "Sair", outside what `/` polls. It has the
secondary button look and a new icon, `names` in `Icon`. The signed-out page and the unavailable
view do not have it.

**Who opens `/names`**, decided in this sequence:

| Case | What happens |
| --- | --- |
| The friend's record cannot be read | The unavailable view, as on the other pages |
| Not signed in, or no longer listed | Sent to `/`, with no query for names |
| The names cannot be read | The unavailable view |
| Otherwise | The page |

**The page**, from top to bottom: level 1 heading, introduction, field with its hint, message,
button, link back to `/`, heading with the count, reload note, names. It uses `NightView` in its
480 px form, loads once and does not poll. The introduction says that picks are still typed.

**The names** are a plain list in one column, all of them, as stored. The order is alphabetical in
Portuguese (`pt-BR` collation), so "Érico" is between "Eric" and "Erika"; names that tie follow the
order of their code points. The list has no pages, no search and no scroll area of its own. With no
name, a sentence replaces the count, the reload note and the list.

**The record**, table `famous_names`: `name` and `normalized_name`, plus `id` and timestamps. These
rules belong to the record, so they also bind `pick-from-list`, `correction-from-list` and
`name-removal`:
- `name` follows "The record" in `draft-picks`: cleaned by `cleanPickName`, 1 to 80 characters
  (Unicode code points), with a letter or number. The length is also a database check.
- `normalized_name` is `normalizePickName(name)`. It is unique and never leaves the server.
- The first spelling saved stays. Adding "PELÉ" when "Pelé" is there changes nothing.
- Who added a name is not stored in the record nor shown. Only the log has the friend's `id`.
- **Deletion**: the app never changes or deletes a name. No other table refers to this one: a pick
  keeps its own copy of the name, so a later removal never touches a pick.

**What is sent.** The text of the field, whole. Lines end at LF, CRLF or CR. A line with only white
space or invisible characters is blank and is ignored. Commas, numbering and bullets are not
interpreted: "1. Pelé" is a name. Limits for one sending, both also checked by the server:
- 1,000 lines that are not blank;
- 100,000 characters (UTF-16 units), with each line ending counted as one. That is at most about
  300 KB, under the 1 MB that Next.js accepts in a server action.

**The request** is a server action with one value, `names`. The server decides in this sequence:
1. Not signed in, or no longer listed: `signed_out`, saving nothing; the page then goes to `/`.
2. Malformed: `names` missing, repeated or not text; over a limit; every line blank; or no form at
   all: `failed`.
3. Each line that is not blank is cleaned. Those that break the rules of a name are *invalid*.
4. The valid names are saved in one statement that skips any whose `normalized_name` exists. Those
   skipped, for being stored already or repeated in the text, are *repeated*. For names repeated in
   the text, the first one counts.
5. The database fails: `failed`, and none of the names of this sending is saved.

**The answer**: `{ problem: "signed_out" }`, `{ problem: "failed" }`, or `problem: null` with
`added` (a number), `repeated` (names as cleaned) and `invalid` (lines as sent), both in the order
of the text. `added` counts what this request saved. The three always add up to the lines that were
not blank. After `null`, the page arrives as it is now, with the new names in place.

**Worked example.** "Zico" is stored. The text has the lines "Pelé", "  zico ", an empty line,
"PELE", "...", "Gal  Costa". The answer is `added: 2`, `repeated: ["zico", "PELE"]`,
`invalid: ["..."]`. "Pelé" and "Gal Costa" are saved, and the list is "Gal Costa", "Pelé", "Zico".

**On the screen**, before and after sending:

| Case | Message | Field | Focus |
| --- | --- | --- | --- |
| Nothing but blank lines; not sent | Yes, `alert` | Kept | Field |
| Over a limit; not sent | Yes, `alert` | Kept | Field |
| `null`, no invalid line | The result, `status` | Emptied | Stays on the button |
| `null`, with invalid lines | The result, `status` | Only the invalid lines | Field |
| `failed`, or the call never arrives | Yes, `alert` | Kept | Stays on the button |

- While a request is on its way, the field is read-only and the button does nothing, without losing
  focus. So the text cannot change under the answer, and nothing is sent twice.
- The result has up to three sentences: added, always; repeated and invalid, when there are any.
- The message goes when the button is pressed again, or on a reload.
- The field is a text area, so Enter starts a new line. Only the button sends.

**Interface text**, in `lib/messages/`; the names and numbers are examples:

| Where | Text |
| --- | --- |
| Link on `/`; level 1 heading | Nomes de famosos |
| Tab title | Nomes de famosos · subiualombet |
| Introduction | Uma lista dos quatro. Por enquanto, no draft os nomes ainda são digitados. |
| Field label; button, with a new icon `add` | Nomes para cadastrar; Cadastrar |
| Hint, first sentence | Escreva um nome por linha, sem números nem marcadores. |
| Hint, second sentence | Confira antes: ainda não dá para corrigir nem remover um nome. |
| Nothing typed | Escreva pelo menos um nome. |
| Over a limit | O texto é grande demais. Cadastre até 1.000 nomes por vez. |
| Added: none, one, more | Nenhum nome novo. / 1 nome cadastrado. / 2 nomes cadastrados. |
| Repeated, one | 1 já estava na lista: Pelé. |
| Repeated, more | 2 já estavam na lista: zico, PELE. |
| Repeated, over 20: the first 20, then | e mais 5. |
| Invalid, one | 1 linha não foi cadastrada e continua no campo. + rule |
| Invalid, more | 2 linhas não foram cadastradas e continuam no campo. + rule |
| "+ rule" | Um nome precisa ter uma letra ou número e no máximo 80 caracteres. |
| `failed` | Não foi possível cadastrar os nomes. Tente novamente. |
| Heading of the list | 1 nome cadastrado / 312 nomes cadastrados |
| Reload note | Para ver nomes que os outros cadastraram, recarregue a página. |
| Empty list | Ainda não há nomes cadastrados. |
| Link back | The text and look of the draft page's link |

Numbers from 1,000 are written as "1.000".

**The initial list** (open question 1). The developer pastes it into `/names` after the release, and
again in a local database if wanted. No real list goes into code, tests, documents or commits,
because the repository is public. Tests use made-up names. `docs/setup-guide.md` gains a short
section: how to paste it, that it must not be committed, and how to delete one wrong name by hand
in Neon, which deletes exactly one row by its exact `name`.

**Statements of earlier Briefs this feature amends**: none. `draft-picks` still has typed names.

## Out of scope
- `pick-from-list`: choosing a pick from this list, the search, marking picked names, refusing a
  name not registered, registering from the draft page, and an API route that lists the names.
- `correction-from-list`: "Corrigir" using this list.
- `name-removal`: removing or fixing a registered name in the app.
- Copying names already picked into this list, or this list into a draft.
- Names added by others appearing without a reload; announcing them; showing who added them.
- Checking that a person exists, is famous or is alive, and any celebrity database.
- Uploading a file, exporting the list, categories, photos, or search on this page.
- Telling that two spellings or a nickname are one person. Two people with the same name need a
  distinguishing word, such as "Ronaldo (Fenômeno)".

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda. Tests of stored records use the disposable Postgres. "By hand"
results go in `docs/accessibility.md`.

1. **The way in and who enters.** `/` shows each signed-in friend one link "Nomes de famosos" to
   `/names`, before "Sair", with someone missing, with a start, with an order and with picks. The
   signed-out page and the unavailable view have no such link. Each row of "Who opens `/names`"
   holds: a stranger and a removed friend are sent to `/` with no query for names, and an
   unreadable table gives the unavailable view while `/` still works.
2. **Add and see.** The worked example gives its answer, its stored rows and its list, for a text
   with LF, CRLF or CR. Bia sees Ana's names on her next load. One name alone works. "Pelé" added
   again by anyone gives `added: 0`, and the stored row keeps its `name`, `id` and `updated_at`.
   "P. Silva" and "P Silva" are both stored.
3. **Limits.** 1,000 lines are saved in one sending, and 1,001 are refused; blank lines do not
   count. A text of 100,000 characters passes and one of 100,001 does not, with the same result for
   LF and CRLF. A name of 80 characters is saved; one of 81 is invalid. The page refuses without
   sending; a request made by hand gets `failed`. Each case of step 2 saves nothing. The database
   refuses an empty `name`, one of 81 characters, and a second equal `normalized_name`.
4. **Two at once.** Ana and Bia each add "Pelé" at the same time, Bia as "PELE": one row, one
   `added: 1`, and one `repeated`. Two texts with the same names in opposite orders both end in
   `null`, with each name stored once. Tests hold the first transaction open until the second waits
   on it. When the statement fails, nothing of that sending is stored.
5. **On the screen.** Each row of "On the screen" holds, with its message, field and focus. After
   the worked example the result reads "2 nomes cadastrados. 2 já estavam na lista: zico, PELE. 1
   linha não foi cadastrada e continua no campo." and the rule, and the field has only "...". With
   25 repeated names it shows 20 and "e mais 5". A second press while one is on its way sends
   nothing. With no name, the page shows the empty sentence and no list. The introduction is there
   with and without names.
6. **Private and usable.** What the server sends for `/names`, and every answer, holds no email,
   record `id` or `normalized_name`; `/` receives no registered name. Logs are those of "Edge
   cases". Automated accessibility tests pass on the empty page, the page with names, and each
   message; the field's hint is tied to it, and also its message after invalid lines or a refusal
   by the page. By hand, by keyboard, at 360 px and 1280 px, with 1,000 names, one of 80 characters
   without spaces: nothing overlaps or scrolls sideways, and the field, button and links have a
   visible focus ring.

**Existing tests.** Every test that renders `/` through its page, and the helpers they use, were
read or searched for what they assert of the page; none was run. **One assertion changes**:

| File and line | Now | Justified by | What stays asserted |
| --- | --- | --- | --- |
| `app/page.test.tsx:93-95` | Exact text of `main` | Criterion 1 | Same, plus the link |

Its exact text gains "Nomes de famosos" between the draft's text and "Sair".

Setup only: `testing/useTestDatabase.ts:16-19` must also empty `famous_names`, in any order,
and `testing/heldRequests.ts:36-38` must also clear its trigger.

The closest that must hold unedited, and what each asks of the code:
- `components/draft/boardLink.test.tsx:49-101`, `listsLink.test.tsx`, `liveHomeFocus.test.tsx:46`:
  they count the links of the draft section, so the new link is not in `components/draft/`'s
  section but beside it, in `app/page.tsx`;
- `components/auth/illustrationPlacement.test.tsx:68-78`, `SignedInView.test.tsx` and
  `signOutIcon.test.tsx`: `SignedInView` and the unavailable view do not change;
- `app/page.test.tsx:56-64, 96-98`: "Sair" is the only button of `/`, so the way in is a link;
- `app/draftUnavailable.test.ts:14-18, 75-89` and `app/liveHome.test.tsx:13-16`: `/` makes no query
  for names, whose module they do not replace;
- `app/seasonLists.db.test.ts:246-266` and `app/draftBoard.db.test.ts:74`: only links
  to `/seasons/`;
- `app/api/home/route.db.test.ts:51-56, 117`: only the draft section has a `state` prop;
- `testing/draftPage.harness.ts:58-76`: `<li>` and `<span>` of `/` belong to the draft, so the link
  has neither;
- `app/draftPrivacy.db.test.ts:52-75`, `draftUndoPrivacy.db.test.ts:35-55` and
  `draftPickPrivacy.db.test.ts:71-80`: no `@`, no `id` and no picked name on `/`;
- `components/draft/pickStyles.test.tsx:58-72` and `draftStyles.test.tsx:62-77`: the lists of focus
  rings, so the text area is styled in a new sheet of `components/names/`, with the same checks;
- `components/art/iconEntryPoint.test.tsx:194-223`: `names` and `add` used as literals in `.tsx`;
- `lib/db/captains.db.test.ts:160-188`: it replays named migrations, so none of them is edited.

Project checks: `scripts/checkProject.mjs` wants `id`, `created_at`, `updated_at` and a plural table
name in the schema, a test beside each component with state, no Portuguese outside `lib/messages/`
and no style literal. `scripts/checkPublishedApp.mjs:10` runs `lib/messages/messages.ts` in plain
Node, so that file stays free of imports.

## Edge cases
- **A lost answer**: the names may have been saved. The page says `failed`; sending again is safe,
  and they come back as repeated.
- **A pasted list with numbering or bullets**: each line is saved as it is. The hint warns; there is
  no undo in the app.
- **Names separated by commas**: one name, or an invalid line when over 80 characters.
- **An older page**: it may lack names others added. Adding one of them says it is repeated.
- **Text such as `<b>x</b>`** is a name like any other, always shown as text, also in the result.
- **A friend removed from `ALLOWED_EMAILS`**: sent to `/` on the next load or sending. The names
  they added stay.
- **A query string on `/names`** is ignored.
- **JavaScript off**: the list can be read; the button does nothing.
- **Previews** have no sign-in, so `/names` there always leads to `/`.
- **Logs**: `names_added` (info), with the friend's `id` and the counts `added`, `repeated` and
  `invalid`, also when `added` is 0; `names_add_refused` (warning), with the friend's `id` and the
  reason `bad_request`; `names_add_failed` (error), with the error code and the friend's `id` when
  known; `names_read_failed` (error), with the error code. Never a name, a line, a friend's name or
  an email. `signed_out` logs nothing.
- **Rollback to the previous version**: the page and the link go; the table and its names stay,
  unused, and are there again afterwards. The draft is not affected.

## Open questions / assumptions
**Decided by the developer on 2026-12-26**: the split in three, in this order: `name-register` now,
then `pick-from-list` and `correction-from-list`, both `planned`.

**Herald's defaults, approved by the developer with this Brief on 2026-12-26.** The first was also
asked on its own and that answer is still to come; until then the default stands:
1. **Where the initial list goes in.** Default: pasted into `/names` after the release, as in "The
   initial list", so that it stays out of a public repository. Set aside: a migration, which has the
   names there from the first deploy, in every environment, but publishes them for good. Choosing
   it changes only "The initial list", adds a criterion (each row equals what `cleanPickName` and
   `normalizePickName` give; a name already there is kept) and makes the list needed before the
   build.
2. **No fixing or removing in the app.** Default: neither, and `name-removal` is `planned`. A wrong
   name stays beside the right one, or the developer deletes it by hand. A bad paste can thus leave
   many wrong names. Set aside: removal by any friend, after a confirmation, in this slice.
3. **Same name**: the rule of picks. Case, accents, extra spaces and the kind of apostrophe or
   hyphen are ignored; punctuation counts. Set aside: ignoring punctuation too.
4. **Who added a name is not shown**, and is not kept in the record. Any name added is visible to
   the four, so adding one before one's turn may give an idea away. Set aside: showing the author,
   who could not be known for names added before that.

**Smaller defaults, approved likewise:**
5. **The page is named "Nomes de famosos"**, at `/names`, and says that the draft still uses typed
   names. `pick-from-list` removes that sentence. Set aside: no link on `/` until then.
6. **No confirmation before adding**; the hint warns. Set aside: a dialog with the count.
7. **1,000 names per sending**, and no limit on the total. A longer list goes in parts.
8. **The valid lines are saved even when others are not.** Set aside: all or nothing.

**Still unanswered**: when the 2027 draft happens. If before `pick-from-list` is live, it runs with
typed names, as now. The initial list arrived on 2026-12-26: 91 names, all valid, none repeated. It
is kept outside the repository.

**Size**: six criteria, one table, one screen, one new `lib/` folder: one pass.

For Artificer:
- Save with one insert that skips conflicts and returns the rows inserted, sorted by
  `normalized_name`: two sendings in different orders could otherwise deadlock. Remove repeats of
  the same text first. Queries stop after 5 seconds (`lib/db/getDb.ts`).
- A form sends line breaks as CRLF, so normalize them before counting characters.
- Split and check the text with one pure function in `lib/names/`, used by the page and the server.
  Compare names for the order there too. Reuse `cleanPickName` and `normalizePickName`.
- The element with the role `status` is on the page from the start, or its first text may not be
  read out.
- `BackLink` and the secondary look are in `components/draft/`; share them, do not copy.
- Update `docs/codemap.md` (`components/names/`, `lib/names/`, `/names`).

For Sentinel: `holdEach` in `testing/heldRequests.ts` holds a request, as `draftPickRace.db.test.ts`
in `app/` shows. Lines 36-38 there remove its triggers by table, so `famous_names` must join them.

Owed to `docs/architecture.md` (Loremaster): the table `famous_names`, the page `/names` and its
server action; and what the earlier Briefs list at their ends.
