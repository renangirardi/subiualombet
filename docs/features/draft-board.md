# Draft board

## Context
The draft is a snake: the order reverses each round (`docs/quest-brief.md`, criterion 3). Today `/`
shows only the drawn order. This feature gives the year's draft a page of its own, with its 20 turns
laid out, where `draft-picks` will later put the names. It touches `app/` (one new page),
`components/draft/`, `components/art/`, `lib/draft/` and `lib/messages/`. It needs no migration.

## Scope
**A new page, `/seasons/[year]/draft`**, for example `/seasons/2027/draft`. It only shows; nothing
on it changes the draft. From top to bottom it has:
1. the heading, with the year;
2. who starts: the friend of turn 1, with `FriendAvatar` and the name;
3. one sentence explaining the reversal;
4. a link back to `/`;
5. the five rounds, each with its heading and a numbered list of four turns. Rounds 2 and 4 also say
   that the order is reversed. Each turn shows its number, `FriendAvatar` and the name;
6. the look of `/`: night sky, moon, hill, and the existing cemetery drawing at the foot.

**The turns.** They are numbered 1 to 20 across the whole draft. With four friends, turn `n` is in
round `ceil(n / 4)`, at place `p = ((n - 1) mod 4) + 1` of that round. It belongs to the friend
whose `position` is `p` in rounds 1, 3 and 5, and `5 - p` in rounds 2 and 4. If the order drawn is
Caio, Ana, Duda, Bia:

| Round | Turns | Friends |
| --- | --- | --- |
| 1 | 1 to 4 | Caio, Ana, Duda, Bia |
| 2 | 5 to 8 | Bia, Duda, Ana, Caio |
| 3 | 9 to 12 | Caio, Ana, Duda, Bia |
| 4 | 13 to 16 | Bia, Duda, Ana, Caio |
| 5 | 17 to 20 | Caio, Ana, Duda, Bia |

Each friend has five turns. The last friend of a round also opens the next one.

**On `/`**, the order of a started draft gains a link to that year's page, between the numbered list
and the undo button. With no order there is no link.

**Which years open.** Any year from 2000 to 2100 that has a stored draft, whatever today's date and
whichever year `/` shows. `/` links only to the year it shows.

| Address | What a signed-in friend sees |
| --- | --- |
| A year with a draft | The board |
| A year from 2000 to 2100 with no draft, or whose draft was undone | "No draft", with the year |
| Anything else in place of the year: `1999`, `2101`, `27`, `02027`, `2027.0`, `abc` | "No draft" |
| Any of these with a query (`?x=1`), empty or repeated | The same; the query is ignored |

"No draft" is a heading, one sentence and the link back to `/`, with the same look. It is an
ordinary page, with status 200.

**Who can open it.** The page makes the same check as `/`, before reading any draft. Someone not
signed in, or no longer on the list, is sent to `/`, which has the sign-in button. That happens for
every address of the table alike, so it tells nothing about which drafts exist. After signing in
they are on `/`, one press from the board.

**When it is up to date.** The draft is read each time the page is opened or reloaded. An open page
does not change by itself.

**Interface text**, in `lib/messages/`; 2027 and the round are examples:

| Where | Text |
| --- | --- |
| Link on `/`, and its icon | Abrir o draft de 2027 (a numbered list, `board`) |
| Browser tab, for every address | Draft · subiualombet |
| Heading | Draft de 2027 |
| Who starts, label before the picture and name | Quem começa: |
| Explanation | Cada um escolhe um nome por vez, e a ordem se inverte a cada rodada. |
| Link back, and its icon | Voltar ao início (a left arrow, `back`) |
| Round heading | Rodada 1 |
| Beside the headings of rounds 2 and 4 | Ordem inversa |
| No draft for a valid year, under "Draft de 2027" | Não há ordem sorteada para 2027. |
| Heading when the address has no valid year | Draft |
| The sentence under it | Este endereço não é de nenhum draft. |
| A friend whose name is empty (exists already) | Amigo sem nome |

The link on `/` has the primary button style, and the link back the secondary one. Both icons are
new names in the `Icon` wrapper.

**What later features rely on** (`draft-picks`, `live-draft-room`):
- The address, and that `live-draft-room` makes this same page live instead of adding another.
- The turn rule above, as a pure function of `lib/draft/`, with five rounds as a constant there. It
  also serves the server when it checks whose turn it is.
- Turn numbers 1 to 20 are the `number` that `docs/architecture.md` plans for a pick.
- The page reads one year's order in the shape `/` uses, `startedAt` included. The year in the
  address does not prove that it is still the same draft (`draft-undo`).

## Out of scope
- `draft-picks`: picking, the names picked, the current turn, "it is your turn", empty slots for
  names, and the end of the draft.
- `live-draft-room`: any change on an open page without a reload, an undo included.
- Undoing from this page: `draft-undo` left the question here, and the undo stays on `/` only.
- Starting a draft from this page, or explaining on it why one cannot be started.
- `season-lists` and `captain-choice`: `/seasons/[year]`, the lists and the captains.
- `season-history`: a list of past years, or links to them. Knowing the address is enough here.
- Returning to the board by itself after signing in.
- A sign-out button on the board; it stays on `/`.
- A Portuguese page for addresses outside this feature (see "Open questions").
- An API route: the page reads on the server.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda. Tests of stored records use the disposable Postgres. "By hand"
results go in `docs/accessibility.md`.

1. **The snake.** For the order Caio, Ana, Duda, Bia, the turn function gives exactly the table of
   "The turns". For each of the 24 orders, every friend has five turns, one per round, and rounds 2
   and 4 are round 1 reversed.
2. **The board.** With that order stored for 2027, `/seasons/2027/draft` shows "Draft de 2027",
   "Quem começa:" with Caio, and five lists headed "Rodada 1" to "Rodada 5" with those names. In the
   markup the lists are numbered from 1, 5, 9, 13 and 17. "Ordem inversa" appears with rounds 2 and
   4 only. All four friends see the same, and the order equals the one on `/`.
3. **Linked both ways.** Whenever `/` shows an order, it has one link, "Abrir o draft de" and that
   order's year, to that year's page, between the list and the undo button. With no order there is
   no such link. On the board and on "no draft", "Voltar ao início" leads to `/`.
4. **Every address.** Each row of the address table gives what it says; none makes the page fail.
   With 2026 and 2027 stored, each address shows its own year's order, also on 1 March 2028. After
   Ana undoes 2027, Bia's next load of its page says "Não há ordem sorteada para 2027."; once it is
   started again, the next load shows the new order.
5. **Closed to others, and without a database.** Someone not signed in, or removed from the list, is
   redirected to `/` for a year with a draft, a year without one and an invalid address; no query
   for a draft is made. If the friend or the draft cannot be read, the page shows the unavailable
   view of `/`, with "Sair" working. A failure to read the draft logs `draft_read_failed` with the
   error code only, as on `/`.
6. **Private and usable.** What the server sends for the board, including the data given to browser
   code, holds no email and no record `id`. Automated accessibility tests pass on the board, on both
   forms of "no draft" and on `/` with the link. There is one level 1 heading, and each round has a
   level 2 heading that names its list. By hand, at 360 px and 1280 px, with a 60-character name:
   nothing overlaps or scrolls sideways, and both links work by keyboard with a visible focus ring.

**Existing tests.** **No existing assertion may change.** These are the closest to the link on `/`,
and all hold unedited:
- `components/draft/DraftSection.test.tsx:92-104`: one list in the order's section, its names, and
  no "Sortear" button. The link is outside the list;
- `components/draft/DraftSection.test.tsx:131-137`: the headings of `/`, so the link adds none;
- `components/draft/DraftSection.test.tsx:140-143, 146-154`: nothing without an order; one list,
  between the greeting and "Sair";
- `components/draft/DraftSection.test.tsx:173-177`: four `input, button` controls with no order;
- `components/draft/UndoDraft.test.tsx:50-62`: `UndoDraft` alone draws one button, or nothing, so
  the link belongs to the order and not to the undo;
- `components/draft/UndoDraft.test.tsx:144`: the message is right before the undo button;
- `components/draft/StartDraft.test.tsx:222-229`, `StartDraftPending.test.tsx:126-131`,
  `draftUndoFlows.test.tsx:97-104` and `draftUndoRefusals.test.tsx:82-105`: focus goes to the
  order's heading, never to the link;
- `components/draft/draftStyles.test.tsx:62-77`: exactly four focus rings, so both links use the
  existing `.button` and `.secondary`;
- `app/draftOrder.db.test.ts:168-178`, `app/draftPrivacy.db.test.ts:86-137` and
  `app/draftUndo.db.test.ts:85-93`: names, fills and undo buttons, read from the markup of `/` by
  `testing/draftPage.harness.ts:58-76` and `testing/draftUndo.harness.ts:41-44`. The items of that
  list keep their markup;
- `app/draftPrivacy.db.test.ts:69-73` and `app/draftUndoPrivacy.db.test.ts:46-55`: `order` stays the
  first field of the state; no `@` and no `id`;
- `app/draftUnavailable.test.ts:63-90`: the read for `/` still answers and logs the same;
- `app/page.test.tsx`: its stand-in has no order, so no link;
- `components/art/iconEntryPoint.test.tsx:194-223`: both new icon names are used, as literals;
- `components/art/friendAvatarEntryPoint.test.tsx:94-101`: every picture is a `FriendAvatar`;
- everything in `components/auth/`, whatever is shared to give the board the same look.

## Edge cases
- **The draft is undone while a friend has the board open**: the page stays as it was until a
  reload, then shows "no draft", or the new order if the year was started again. Nothing on the
  page acts on the draft, so an old page can do no harm.
- **The browser's back button** may show the page as it was. Following the link reads it again.
- **1 December, both years started**: `/` shows and links to next year's draft. This year's board
  still opens by its address.
- **1 January**: last year's order leaves `/`, and its board still opens by its address.
- **A friend replaced in `ALLOWED_EMAILS` after the start**: the board keeps the original four, the
  one who left with the neutral fill. The new friend can open it and is not in it. The one who left
  is sent to `/`.
- **Two friends with the same name**: told apart by picture and color, as on `/`.
- **An empty name**: "Amigo sem nome" in every turn, and after "Quem começa:".
- **A name or photo changed at a later sign-in**: the next load shows the new one.
- **A photo that fails to load**: its substitute, in the friend's turns and by "Quem começa:".
- **The year written with encoded characters or other digits** (`%202027`, `２０２７`): not a valid
  year. Only four plain digits, 2000 to 2100, are.
- **The session ends while the board is open**: the page stays until a new load, which goes to `/`.
- **JavaScript off**: the board and both links work.
- **Logs**: opening the board logs nothing. Neither does an invalid address.
- **Rollback to the previous version**: nothing stored changes. The address stops existing, and `/`
  no longer links to it.

## Open questions / assumptions
**Herald's defaults, confirmed as written by the developer on 2026-12-25**, at this Brief's
Checkpoint:
1. **Each round is a vertical list**, one turn per line, so the page is long on a phone: 20 lines
   with 64 px pictures. A line has room for a long name and, later, for the famous name picked. Set
   aside: a grid of four columns by five rows, which is much shorter, but leaves some 70 px per
   column at 360 px, too little for many names.
2. **The undo stays on `/` only.** Set aside: offering it here too, which needs its own answers and
   focus rules for a page whose draft has just gone.
3. **Any stored year opens by its address**; `/` links only to the one it shows. Set aside: only the
   current and next years, which would break a saved link on 1 January.
4. **A visitor who is not signed in is sent to `/`** and, after signing in, opens the board from
   there. Set aside: a sign-in button on the board that returns to it, which changes the sign-in.
5. **No note that picking is not ready.** Until `draft-picks` is built, the board shows turns but no
   way to pick. Set aside: a temporary sentence saying so.
6. **"No draft" is an ordinary page with a way back**, for a missing year and for a wrong address.
   Set aside: a "not found" answer (404); sending the friend to `/` with no explanation.
7. **The friend's own turns are not marked.** Pictures and colors tell the four apart. Set aside:
   "(você)" beside their name, which fits better with "it is your turn" in `draft-picks`.
8. **Turns are numbered 1 to 20.** Set aside: 1 to 4 in each round.
9. **The wording above**, a primary link on `/`, and the two icons.

For the developer to decide, outside this feature: an address the app does not have, such as `/abc`,
shows Next.js's own page in English, against criterion 15 of the Quest Brief. This was already so.
Herald suggests a small backlog entry, `not-found-page`. It is not added without a decision.

**Size**: checked against the Guild's signals. Six criteria, one new screen, no new `lib/` folder,
and no part that is useful alone, so there is no further split.

For Artificer:
- `app/readDraftState.ts` already turns a stored season into the order for the screen. Share that
  step; `findSeasons([year])` serves one year.
- Check the year with a strict pattern and `isSeasonYear`, after the access check and before any
  query. `lib/draft/` stays pure.
- Read the bundled guides of the installed Next.js (`AGENTS.md`) on page `params`, `redirect` and
  `Link`. Confirm that following the link never shows a board kept from before an undo.
- `redirect` works by throwing, so it must not be inside the `try` that turns failures into the
  unavailable view.
- The moon, the hill and the column are in `components/auth/authViews.module.css`. Share them
  instead of copying them. `components/auth/authViews.test.tsx` is at its line limit.
- A new stylesheet in `components/draft/` gets the checks of `draftStyles.test.tsx`.
- The installed icon set has `ListOrdered` and `ArrowLeft`. Update `docs/codemap.md`: the page is no
  longer planned, and becomes live with `live-draft-room`.

For Sentinel: `visit` in `testing/googleSignIn.harness.ts:88-95` accepts only `/`, so the board
needs a helper of its own. The shared clock starts on 31 December 2025 in São Paulo.

Owed to `docs/architecture.md` (Loremaster), not edited here:
- "Access and privacy": `/` stays the landing page after sign-in, and the board sends anyone who
  does not pass the check there.
- "Live updates": the board loads once, with no refresh on focus, until `live-draft-room`.
- "API": `GET /api/seasons/[year]` is not built with the board, which reads on the server.
- Still owed from `draft-order` and `draft-undo`: see the ends of those Briefs.
