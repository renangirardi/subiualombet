# Live draft room

## Context
The four friends draft together while talking on Discord, and `docs/quest-brief.md` (criterion 12)
wants a pick on the other screens within 5 seconds, without a reload. This makes the page of
`draft-board` follow the draft by itself, by polling (ADR 0001). It touches `app/`, `app/api/`,
`components/draft/`, `components/art/`, `lib/draft/`, `lib/messages/`, and two new folders,
`hooks/` and `lib/contracts/`. No migration.

## Scope
**On `/seasons/[year]/draft`**, picks, turns, corrections, an undo and a new draw made elsewhere
appear by themselves. A friend's typed text, open dialog, focus and scroll are not disturbed.

Words used below: an **update** is a good answer from the route; the **answer's page** is the page a
server action sends back with its own answer, as today.

### The route: `GET /api/seasons/[year]`
It decides in this sequence. Every answer it builds has `Cache-Control: no-store`.

| Step | Case | Status and body |
| --- | --- | --- |
| 1 | Not signed in, or no longer listed | 401, `{ "error": "NOT_SIGNED_IN" }` |
| 1 | The friend's record cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 2 | `year` is not four plain digits from 2000 to 2100 | 404, `{ "error": "NO_SUCH_YEAR" }` |
| 3 | The draft cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 4 | The year has no draft | 200, `{ "board": null }` |
| 4 | The year has a draft | 200, `{ "board": { ... } }` |

- `board` is what the page already gives the board, and nothing more: `year`, `startedAt`, `players`
  (`position`, `name`, `imageUrl`, `listPosition`), `picks` (names in turn order), `onTurn` and
  `ownPosition` (null for someone who is not a player).
- **The route says whose place it is**, because the page's first value does not last: a new draw
  changes it. If another friend signs in on the same browser, the next update shows the page as that
  friend's, with their field and "Corrigir" buttons.
- Steps 1 and 2 make no query for a draft. A query string is ignored. Only `GET` is offered, with no
  permission for other sites to read it.
- **Logs**: nothing for 200, 401 or 404. A 503 logs what the page logs today, once per request:
  `friend_record_failed` or `draft_read_failed`, with the error code only.

### When the page asks
It asks for any valid year, with or without a draft, past years included. An address with no valid
year never asks.

| Moment | What happens |
| --- | --- |
| The page loads | First request 2 seconds later; none if the draft is over |
| A request gets its update | The next leaves 2 seconds after |
| A request fails | The next leaves after 2, 4, 8, 16, then 30 seconds; an update resets this |
| 5 seconds with no answer | The request is abandoned, and counts as failed |
| The tab is hidden | Nothing more leaves; an answer already on its way still counts |
| The tab is visible again, or the network is back | One leaves at once; an older one is abandoned |
| The draft has 20 picks | It stops. Each return to the tab asks until it gets one update |
| 30 minutes with no change | It pauses, until one of the events below |
| 401 | It stops, and the browser goes to `/`, as on a reload |

- There is never more than one request on its way. Failed means: no network, no answer in time, any
  status but 200 and 401, or a body that is not the one above. While the tab is hidden, or during
  the pause, the network coming back starts nothing.
- **A change** is any difference in what is shown: draft, picks, names, photos or whose place it is.
  An answer with the same content is not one, and neither is typing or pressing.
- The 30 minutes count from the last of: load, change, return to the tab, resume. A pause ends with
  the resume button, a return to the tab, or a change brought by one's own pick or correction.
  Ending it asks at once. The pause also comes while requests are failing.
- After pick 20 there is no pause: a return to the tab asks until one update, with the usual waits
  and without the 30-minute limit (developer, 2026-12-25).
- If a finished year gets a new, unfinished draft, asking starts again.

### Which state wins
1. An update is dropped if an answer's page was applied after its request left. Another request then
   leaves at once. An abandoned request never changes the page.
2. An answer's page meets an update that was applied while that call was on its way:

| The two | What stays |
| --- | --- |
| Different `startedAt` | The later draft |
| Same draft, different number of picks | The one with more picks |
| Anything else | The answer's page, and a request leaves at once |

So a pick never disappears once shown. In the last row, another friend's correction or undo that
crossed this call may be hidden for the length of one request.

### What a friend has in hand
**The pick field.** Its text stays while the same turn of the same draft is this friend's. Otherwise
it goes with the field, as today.

**The pick confirmation** is never closed or changed by an update: not when the name was taken, the
turn has passed, or the draft was undone or replaced. Confirming gets the server's answer, and
"Voltar" closes it.

**The correction dialog**, when an update changes the saved name of its pick:

| State of the dialog | What happens |
| --- | --- |
| The field has exactly the saved name | "Nome salvo" and the field both show the new name |
| The field has other text | The text stays, "Nome salvo" changes, `changed` shows at once |
| The field has other text, which once cleaned is the new name | No message; saving closes, unsent |
| A correction is on its way | "Nome salvo" changes; nothing is said until the answer |

- `changed` replaces any message there. It does not move focus. The next save sends as `current` the
  name now shown.
- If the saved name changed while a correction was on its way and the answer is `name_taken` or
  `failed`, the message is `changed`, unless the next rule applies.
- If the draft is gone or replaced, the dialog closes and its text is dropped. That acts as `undone`
  in `pick-correction`: the message if there is a newer draft, and the same focus.

**A lost answer.** `failed`, for a pick or a correction, when the screen already shows that turn of
that draft with the very name sent, is treated as `null`: it was saved.

**The undo dialog** is only on `/`, so this page has none.

**Messages below the turn line or by the pick field** also go at the first change of turn or of
draft after they appeared. An `undone` with nothing to show is over: a later draw does not bring it
back. A late message below a corrected name stays as `pick-correction` says.

**Focus.** An update moves it only if the focused element left the page and no dialog is open: to
the turn line, or to the level 1 heading without a draft. The link back counts as gone when the page
goes from "no draft" to the board or back. A dialog that closes to a button no longer there uses the
same two places.

**Scroll.** The app never scrolls because of an update, not even to focus. Where a browser does not
hold its place when content above changes height, the shift is accepted.

### What is seen and said
**The notice** is a box at the top of the page, above the heading, in the normal flow. It pushes the
rest down, covers nothing and does not follow the scroll. There is one at a time; the pause wins.
- **Disconnected**: 6 seconds without an update, counted from the last of: update, load, return to
  the tab, resume. The board and its buttons stay. It goes with the next update.
- **Paused**: with a button to resume. Pressing it removes the notice, asks at once, and moves focus
  to the turn line, or to the heading without a draft.
- After pick 20 there is no notice, except while a return to the tab cannot get its update.

**Announcements** go to one hidden element with the role `status`, always on the page and outside
the board. It is polite and moves no focus. The visible notice has no live role, so it is not read
twice. What the friend saved on this very page is not announced: focus already goes to the turn
line.

| Change | Announcement (2027, Caio, Pelé and Ana are examples) |
| --- | --- |
| One new pick | Caio escolheu Pelé. + turn |
| Several at once | 3 novas escolhas. + turn |
| A draw, on a page with no draft | A ordem de 2027 foi sorteada. + turn |
| Another draw in place of the one shown | Um novo sorteio de 2027 foi feito. + turn |
| The draft was undone | O sorteio foi desfeito. Não há ordem sorteada para 2027. |
| The notice appears | The text of the notice |
| The disconnected notice goes by itself | Conexão recuperada. |
| A correction, a friend's name or photo | None |

"+ turn" is one of: "É a sua vez!", "Quem começa: Caio.", "Agora é a vez de: Ana.", "O draft
terminou: cada um tem seus cinco nomes." A new draw that already has picks is announced as a draw.

**While a dialog is open** the rest of the page is inert, so nothing is announced. When it closes,
one announcement tells the difference between what was last said and the page as it is then.

**Interface text**, in `lib/messages/`, besides the table above:

| Where | Text |
| --- | --- |
| Disconnected, first sentences | Sem conexão com o draft. Esta página pode estar desatualizada. |
| Disconnected, the rest | Tentando de novo. Se demorar, recarregue a página. |
| Paused | Esta página parou de se atualizar, porque nada mudou em 30 minutos. |
| Its button, with a new icon, `resume` in `Icon` | Voltar a atualizar |

A turn that arrives shows today's "É a sua vez!" and field, with no sound and the same tab title.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-board`: an open page stays as it was, after an undo or a lost session too | It changes |
| `draft-picks`, `pick-correction`: the others see a change when they reload | By themselves |
| `draft-picks`: a message goes when the button is pressed, or on a reload | Also as above |
| `draft-picks`, `pick-correction`: `failed` always shows its message | Not for a lost answer |

## Out of scope
- `live-home`: anything on `/` without a reload: friends signing in, the order appearing or going,
  and the undo button going at the first pick. `draft-order`, `draft-undo` and `draft-picks` hand
  this to `live-draft-room`; since the split, those lines mean `live-home`. It reuses `hooks/`.
- `notifications`: any signal while the tab is hidden or the app is closed.
- `captain-choice`: captains, in the route and on the page. `season-lists`: `/seasons/[year]`.
- Seeing who is connected or what a friend is typing; sounds; animations shared by all screens.
- Marking a corrected name, which `pick-correction` decided against.
- Changing how a start, an undo, a pick or a correction is sent, or starting or undoing from here.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. Tests of
stored records use the disposable Postgres; tests of time use a controlled clock. "By hand" results
go in `docs/accessibility.md`.

1. **Within 5 seconds.** With each request answered within 1 second, a pick, a correction, an undo
   and a new draw each show on another visible page within 5 seconds of being saved, with no reload.
   When Caio picks "Pelé", Ana's page shows it in turn 1, "É a sua vez!" and the field. A page
   saying "Não há ordem sorteada para 2027." becomes the board after a draw, and says it again
   after an undo. By hand, with four browsers, a whole draft of 20 picks.
2. **When it asks.** Each row of "When the page asks" holds, with no second request while one is on
   its way. With no change, the pause comes at 30 minutes and not before; each event of the list
   restarts the count, and typing does not. It holds for a year with no draft and for an unfinished
   draft of 2020. `abc` never asks.
3. **Nothing in hand is lost.**
   - Each row of the correction table, and `changed` followed by a save that sends the name shown.
     An untouched field never sends an old spelling back.
   - With the confirmation of turn 1 open, an update with that turn taken, one with the draft undone
     and one with a new draft leave it open; confirming then gives `turn_over` or `undone`, with the
     message and focus of `draft-picks`. After "Voltar", focus is on the turn line or the heading.
   - Text in the pick field, the caret and focus survive updates of the same turn. The rules for
     messages, a lost answer, and focus each hold. No update calls for a scroll.
4. **Never backwards, and failures.** Both rules of "Which state wins", forced by holding responses,
   with each row of its table. After three failures the waits are 2, 4 and 8 seconds, and an update
   returns them to 2. The disconnected notice comes at 6 seconds, not before, and goes with the next
   update. A 401 leads to `/`.
5. **Private and closed.** Each row of the route's table gives its status, body and `no-store`. A
   stranger and a removed friend get the same 401 for 2027, 2028 and `abc`, with no query for a
   draft. For each of the four friends, `board` equals what the page gives the board. No answer
   holds an email, record `id` or `normalized_name`. Logs are as in "The route". When Bia signs in
   on Ana's browser, the next update has Bia's `ownPosition` and `onTurn`.
6. **Announced and usable.** Each row of the announcement table is said once, in the `status`
   element. With a dialog open nothing is, and closing it after two picks says one sentence for
   both. Automated accessibility tests pass on the board and "no draft" with each notice. By hand,
   at 360 px and 1280 px: the notice covers nothing and nothing scrolls sideways; the resume button
   works by keyboard, with a visible focus ring; and a screen reader says a pick.

**Existing tests.** The tests that draw this page or its board were read, except
`app/draftPicks.db.test.ts`, `app/pickCorrection.db.test.ts` and the two `Refusals` suites, which
were only searched for what they read of it. **No existing assertion changes**, and no setup does,
if the first request leaves 2 seconds after load, the page needs no `useRouter`, and `DraftBoard`
keeps its props and still draws without the live part around it. The closest:
- `app/draftBoardPage.test.tsx:67-69, 81-83`: one level 1 heading; the drawing stays last in `main`;
- `app/draftBoardAccess.db.test.ts:85-88, 94-95`: `"players":[` in the props, no `@`, no `id`; one
  `findSeasons` and no log per load;
- `app/draftPickPrivacy.db.test.ts:66` and `app/pickCorrectionPrivacy.db.test.ts:56-57`: `"picks"`
  and `"ownPosition"` in the props, as today;
- `app/draftBoard.db.test.ts:56, 90, 138, 192`: identical pages, and a plain `<p>` in "no draft";
- `components/draft/PickProvider.test.tsx:101-106, 127-130, 137-141`: a message that arrives with
  its new page is shown, and goes only at the change after that; `:149`: one "É a sua vez!";
- `components/draft/PickProvider.test.tsx:155-160`: another turn empties the field;
- `components/draft/CorrectionDialog.test.tsx:85-92, 201-205`, `correctionFlows.test.tsx:105-130`:
  no `changed` when one's own name arrives before its answer;
- `components/draft/CorrectionDialog.test.tsx:177-182`: a replaced draft closes the dialog;
- `components/draft/correctionFlows.test.tsx:66-75`: the text stays, and the shown name is sent;
- `components/draft/correctionPending.test.tsx:99-129`: late messages, and focus only if lost;
- `components/draft/pickStyles.test.tsx:63-67` and `draftStyles.test.tsx:67-72`: the lists of focus
  rings, so the resume button uses `.button` or `.secondary`;
- `components/art/iconEntryPoint.test.tsx:221-222`: `resume` used as a literal.

## Edge cases
- **The same friend on two devices**: a pick made on one ends the turn on the other, whose open
  confirmation then gets `null` for the same name, or `turn_over`.
- **A friend with two turns in a row** (4 and 5): after turn 4 is saved elsewhere, the field is
  empty and "Voltar" returns focus to its button.
- **Another friend signs in on the same browser** with a dialog open: it stays, and sending gets
  `failed`, as today.
- **A friend removed from `ALLOWED_EMAILS`**: sent to `/` at the next request, losing typed text.
- **Picks deleted by hand** (setup guide): an update shows fewer picks. Only the table of "Which
  state wins" prefers more. A correction of a pick that left closes for good, with no message; focus
  goes as under "Focus".
- **The browser's back button** may show an old page, corrected by its first request.
- **A new version of the app is published**: an old page that cannot read the answers shows the
  disconnected notice, which suggests a reload. A rollback that removes the route does the same.
- **The database asleep or down**: 503 or no answer in time, so the notice; at most one request and
  one log line every 30 seconds per page, after the first minute.
- **JavaScript off**: the page is as it was when loaded.
- **Text such as `<b>x</b>`** in a name is text in the announcement too.

## Open questions / assumptions
**Decided by the developer on 2026-12-25**: the split. `live-draft-room` now, `live-home` `planned`.

**Herald's defaults, all confirmed by the developer on 2026-12-25**, at this Brief's Checkpoint:
1. **Asking stops after pick 20.** A later correction reaches other open pages when their tab is
   visible again, or on a reload. Set aside: asking slowly after the end.
2. **No signal while the tab is hidden**, "É a sua vez!" included; the friends are on Discord. Set
   aside: reopening ADR 0001, or `notifications`.
3. **A correction is not announced to screen readers.** The split proposal had one announcement per
   change, but `pick-correction` decided that nobody is told of a correction. Set aside: "O nome da
   escolha 1 foi corrigido para Pelé."
4. **A new order in place of another has no visible explanation** for who was only looking. Set
   aside: the text of `undone` below the turn line.
5. **The notice stays at the top**, so it is not seen by who has scrolled down. Set aside: a bar
   fixed to the screen, which covers content at 360 px.
6. **An open pick confirmation stays** when it can no longer work. Set aside: closing it.
7. **An edited correction keeps its text** and says `changed`. Set aside: changing it silently.
8. **Typing does not postpone the 30-minute pause.** Set aside: counting it as activity.
9. **A lost session goes to `/`** without a message. Set aside: a message on the board.
10. **The times** (5 seconds to give up, 6 to the notice, waits up to 30) **and the wording above**.

**Size**: six criteria, one route, one new `lib/` folder. The Guild sets no line limit for a Feature
Brief. Not split again: without the rules on dialogs and order, polling would damage typed text and
saved spellings.

For Artificer:
- Use `fetch` and ordinary state, not `router.refresh()` or a transition: React can hold those
  behind a pick on its way (`testing/correctionBoard.harness.tsx:24-25`). An answer's page is a new
  prop.
- `readDraftBoard` and `readFriend` in `app/` already serve steps 1, 3 and 4. The route must read
  headers or export `dynamic`, so that it is never prerendered. The installed guide says a `GET`
  handler is not cached by default, and `Cache-Control` is still set for browsers and the CDN.
- `useConfirmedAction` is shared with the start and the undo: do not change what those do.
- The announcement as a pure function in `lib/draft/` that returns what changed, not text.
- `lib/contracts/` holds the answer's schema, used by the page. `hooks/` knows of polling, and
  nothing else does. Update `docs/codemap.md`.

For Sentinel: jsdom has no layout, scroll or navigation, so test the calls. The caret, the shift of
content and the screen reader are by hand.

Owed to `docs/architecture.md` (Loremaster): "Live updates", that one failed request fits in 5
seconds only if answers are quick (about 0.3 seconds), and that corrections after pick 20 wait for a
return to the tab; "API", the shape above, without captains until `captain-choice`; and what the
earlier Briefs list at their ends.
