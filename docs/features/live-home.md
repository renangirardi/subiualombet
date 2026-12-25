# Live home

## Context
Before the draft, the four friends meet on `/`: they sign in, one of them draws the order, and a
mistaken draw is undone (`docs/quest-brief.md`, criteria 1 and 2). Today each must reload to see
what another did. This makes `/` follow the draft by itself, with the polling of `live-draft-room`.
It touches `app/`, `app/api/`, `hooks/`, `components/draft/`, `lib/draft/`, `lib/contracts/`,
`lib/messages/` and `testing/`. No migration. The file list is at the end.

## Scope
**On `/`, signed in**, friends signing in, an order appearing, going or being replaced, and the end
of the undo at the first pick show by themselves. An open confirmation, the chosen year, focus and
scroll are not disturbed. The signed-out page and the unavailable page never ask.

"Update", "answer's page", "failed" and "change" mean the same as in
`docs/features/live-draft-room.md`; a change here is any difference in what the route's `draft`
holds. **What this Brief does not say works as it does there.**

### The route: `GET /api/home`
It decides in this sequence. Every answer it builds has `Cache-Control: no-store`.

| Step | Case | Status and body |
| --- | --- | --- |
| 1 | Not signed in, or no longer listed | 401, `{ "error": "NOT_SIGNED_IN" }` |
| 1 | The friend's record cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 2 | The draft cannot be read | 503, `{ "error": "UNAVAILABLE" }` |
| 2 | Otherwise | 200, `{ "draft": { "order": ..., "start": ... } }` |

- `draft` is what the page already gives the draft section (`DraftState`), and nothing more:
  - `order`: null, or `year`, `startedAt`, `hasPicks` and four `players` (`position`, `name`,
    `imageUrl`, `listPosition`);
  - `start`: null, or `kind` "waiting" with `names` and `missing`, or `kind` "ready" with `years`.
- It is the same for the four friends, and holds no pick, email or record `id`.
- Step 1 comes first and makes no query for a draft. A query string is ignored. Only `GET`.
- **Logs**: nothing for 200 or 401. A 503 logs `friend_record_failed` or `draft_read_failed`, once
  per request, with the error code only.

### When the page asks
The table of `live-draft-room` holds, with its times: every 2 seconds, waits of 2 to 30 seconds
after failures, 5 seconds to give up, nothing while the tab is hidden, a pause after 30 minutes with
no change. Two rows differ:

**Over.** The page stops when `start` is null and the order has a pick: only a new calendar year, a
friend's new name or photo, or records changed by hand could still alter it.

| `/` shows | Asks |
| --- | --- |
| Someone missing, or a start | Yes |
| An order with no pick, with or without a start | Yes: it can be undone, or get its first pick |
| An order with picks, and the other year's start or who is missing for it | Yes |
| An order with picks, and no start | No. Each return to the tab asks until it gets one update |

If an update then shows something that is not over, such as a new year, asking starts again.

**A 401** stops it, and the browser loads `/` afresh, once. It cannot loop: that page makes the same
check, so it is the sign-in page, which never asks.

### Which state wins
Rule 1 of `live-draft-room` holds: an update whose request left before an answer's page was applied
is dropped, and another request leaves at once. When an answer's page meets an update applied while
that start or undo was on its way:

| The two | What stays |
| --- | --- |
| Orders of the same year, different `startedAt` | The one with the later draft |
| The same draft, and only one has `hasPicks` | The one with `hasPicks` |
| Anything else | The answer's page, and a request leaves at once |

What stays is the whole state, never a mix of the two.

### What a friend has in hand
**An open confirmation**, of a start or an undo, is never closed or changed by an update, even when
its year is no longer offered or its draft is gone. Confirming gets the server's answer, as today:
a start of a year already drawn changes nothing and shows the order; an undo never touches a newer
draft. Once closed, it does not open again by itself. Today a start's confirmation leaves the page
with its section; that changes.

**The chosen year** stays while it is offered; otherwise the suggested one is selected. A friend who
chose none sees the selection follow the suggested year.

**A lost answer.** `failed` is read again against what the screen already shows:

| Sent | The screen shows | Treated as |
| --- | --- | --- |
| Start | An order of that year | Done, with no message |
| Undo | That draft, with a pick | `picked` |
| Undo | A newer draft of that year | `replaced` |
| Undo | No order of that year | `null` |

**Messages** of a start or undo (`failed`, `replaced`, `picked`) also go at the first change, after
they appeared, of the draft shown or its `hasPicks`; the start's, also of the years offered. A
message that arrives with its own page is shown.

**Focus.** An update moves it only if the focused element left the page and no dialog is open. It
goes to the first of these on the page: "Ordem do draft de 2027", "Sorteio da ordem", the greeting.
The same three serve the resume button, and "Voltar" or Escape when the button that opened the
dialog is gone or belongs to another draft. After an answer, focus goes where `draft-order`,
`draft-undo` and `draft-picks` say.

**The greeting** and its photo stay as loaded: they change on a reload or with an answer's page.

### What is seen and said
**The notice** is that of `live-draft-room`, with the same two texts, button and rules. It stands at
the top of the draft section, below the greeting. When `/` is over there is none, except while a
return to the tab cannot get its update.

**Announcements** go to one hidden `status` element, always on the signed-in page. While a dialog is
open nothing is said, and one announcement follows when it closes. **What is on screen when the
friend's own start or undo is answered is not announced**: focus and messages already tell it.

| Change (2027 and the counts are examples) | Announcement |
| --- | --- |
| An order, where there was none | A ordem de 2027 foi sorteada. |
| Another draft of the same year | Um novo sorteio de 2027 foi feito. |
| Another year's order in its place | Esta página agora mostra a ordem de 2026. |
| No order any more | A ordem de 2027 não está mais nesta página. |
| The first pick of the order shown | The text of `picked`: "O draft já tem escolhas, [...]" |
| Fewer missing | Mais um amigo entrou. Falta 1 amigo. / Mais 2 amigos entraram. Falta 1 amigo. |
| More missing, or a start that must wait again | Falta 1 amigo. |
| Someone missing, then a start | Os quatro amigos já entraram. Qualquer um pode fazer o sorteio. |
| The notice appears; the disconnected one goes by itself | Its text; Conexão recuperada. |
| Years offered, names, photos | None |

A change of the order is told alone, without the rows on who is missing. "Não está mais nesta
página" is also true on 1 January, when the order leaves without being undone.

**The year** is the server's at each request, so 1 December and 1 January show at the next update;
a page that is over gets it on return to the tab.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-order`, `draft-undo`: the others see a change when they reload `/` | By themselves |
| `draft-order`: the last friend's sign-in shows on the next load | By itself |
| `draft-undo`: the message goes when the button is pressed, or on a reload | Also as above |
| `draft-order`, `draft-undo`: `failed` shows its message | Not for a lost answer |

## Out of scope
- `live-draft-room`: `/seasons/[year]/draft`, its route and its wording, which stay as they are.
- `captain-choice`, built at the same time: `/seasons/[year]`, captains and the Prisma schema. `/`
  shows no captain and gets no link from this feature.
- `notifications`: any signal while the tab is hidden or the app is closed.
- Who is connected, who drew or undid, or a visible line saying that something changed.
- Changing how a start or an undo is sent or decided. The unavailable page still needs a reload.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the date is 15 June 2027 unless stated, so 2027 is suggested
and 2028 is the other year. Tests of stored records use the disposable Postgres; tests of time use a
controlled clock. "By hand" results go in `docs/accessibility.md`.

1. **It follows.** On Ana's open `/`, with no reload and each request answered within 1 second, each
   of these shows within 5 seconds of being saved: Duda, the last one missing, signs in and the
   start appears; Bia draws 2027 and the order replaces the start; Bia undoes it and the start is
   back; she draws again and the new order shows; Caio saves the first pick and the undo button
   goes, while the order and the link stay. By hand, with two browsers.
2. **When it asks.** Each row of "Asks" holds, with the times of `live-draft-room` and never two
   requests at once. The pause comes at 30 minutes without a change. The signed-out and unavailable
   pages make no request. A 401 loads `/` once and nothing more leaves. At `2027-12-01T03:00:00Z`, a
   page showing 2027's order with no pick gains the start of 2028 at its next update; one that was
   over gains it on return to the tab.
3. **Nothing in hand is lost.** With the confirmation of a start, then of an undo, open: an update
   with the order drawn, gone, replaced or picked leaves it open, and confirming sends the year, or
   year and `startedAt`, it opened with. Closed, it stays closed after later updates. 2028, once
   chosen, stays chosen while offered. Each row of "A lost answer", the end of messages and each
   focus rule hold. No update calls for a scroll.
4. **Never backwards.** Rule 1 and each row of "Which state wins", forced by holding responses. A
   later draft, or a first pick, shown by an update during one's own call does not vanish when an
   older page with that year's order arrives.
5. **Private and closed.** Each row of the route's table gives its status, body and `no-store`. A
   stranger and a removed friend get the 401 with no query for a draft. For each state of the
   "Asks" table, `draft` equals what the page gives the section, for all four friends, with no email
   and no record `id`. Logs are as in "The route".
6. **Announced and usable.** Each row of the announcement table is said once, in the `status`
   element; one's own start and undo are not. With a dialog open nothing is, and "Voltar" after two
   changes says one announcement. Automated accessibility tests pass with someone missing, a start
   and an order, with each notice. By hand, at 360 px and 1280 px: the notice covers nothing,
   nothing scrolls sideways, and the resume button works by keyboard with a visible focus ring.

**Existing tests. No existing assertion or setup changes**, by reading them; none was run. This
holds if the first request leaves 2 seconds after load, `DraftSection`, `StartDraft` and `UndoDraft`
keep their props and still work without the live part, and the names the hook tests import stay.
Closest:
- `app/page.test.tsx:92-98`: exact text of `main`, two elements by the greeting, one button; so the
  `status` element starts empty;
- `app/draftPrivacy.db.test.ts:71-73` and `testing/draftUndo.harness.ts:18`: `"state":{"order":` and
  `"order":{"year":...,"startedAt":` in the props, so the page still passes a `state`;
- `app/friendAvatar.db.test.ts:35-38`: one `<span class="..." aria-hidden="true">`;
- `app/draftUnavailable.test.ts:84-89`: a signed-out visit reads no draft;
- `components/draft/StartDraft.test.tsx:72-74`: nothing drawn with no year and no open dialog;
- `components/draft/UndoDraft.test.tsx:100-127, 169-185` and `draftUndoRefusals.test.tsx:83-167`:
  the open undo keeps its draft; messages and focus after a refusal, and after "Voltar";
- `components/draft/draftUndoFlows.test.tsx:170-193`: an old failure or year does not come back;
- `components/draft/LiveNotice.test.tsx`, `hooks/*.test.tsx`: the draft page and its polling.

## Edge cases
- **Another friend signs in on the same browser**: the next update is asked for as that friend, and
  shows the same draft. A start or undo is theirs, and its page brings their greeting.
- **Signed out in another tab, or removed from the list**: the sign-in page at the next request. An
  open confirmation goes; a start or undo already sent may still take effect, as today.
- **Two friends draw at once**: both see the one saved order, with no error.
- **An order undone and drawn again between two updates**: it is "Um novo sorteio", with a new undo
  button. Focus on the old one goes to the order's heading, never to the new button.
- **The order of another year takes the place of the one shown**: a focused "Abrir o draft" link
  keeps its focus and now names the other year.
- **1 January, with an order of the year that ended**: it goes. An undo open for it is refused by
  the server, with no message.
- **A listed address replaced**: a start may go back to "someone missing"; an open one gets
  `failed`, with no message, as the section explains it.
- **A friend signs in and another's name changes at once**: only the count is announced.
- **Picks deleted by hand**: a page that is over learns of it on return to the tab.
- **The database asleep or down, a new version, a rollback without the route**: the disconnected
  notice, as in `live-draft-room`. What is on screen stays.
- **The browser's back button** may show an old page, corrected by its first request.
- **JavaScript off**: the page is as it was when loaded.

## Open questions / assumptions
**Decided by the developer on 2026-12-25**: the split from `live-draft-room`, and building this now,
in parallel with `captain-choice`. The coordinator's plan is that this one merges to `main` first.

**Herald's defaults, all confirmed by the developer on 2026-12-25**, at this Brief's Checkpoint:
1. **The route is `/api/home`**, one answer with all that `/` shows. Set aside: `GET /api/seasons`,
   whose name promises every year; asking `/api/seasons/[year]` for two years, which has neither who
   is missing nor which year to show.
2. **2 seconds in every state**, also while waiting for sign-ins, with the 30-minute pause. Set
   aside: a slower pace, such as 10 seconds, before the draw.
3. **It stops when only the calendar could change the page**, and a return to the tab checks. Set
   aside: asking until the pause.
4. **An open confirmation stays** when it can no longer work, as on the draft page. Set aside:
   closing it with a message.
5. **A lost session goes to the sign-in page** without a message. Set aside: a message and a button.
6. **The greeting does not follow** a new name or another friend on the same browser. Set aside:
   sending the friend's own name and photo in the route.
7. **The notice keeps "Sem conexão com o draft"**, below the greeting. Set aside: "com o jogo", a
   second wording; the top of the page, which changes `SignedInView`.
8. **An arrival is announced by number, not by name**; the names are on the list. Set aside: "Bia
   entrou."
9. **No visible line explains a change** made by others, such as an order gone. Set aside: a line in
   the section.
10. **The wording of the announcements** that are new: "Mais um amigo entrou.", "Mais 2 amigos
    entraram.", "Esta página agora mostra a ordem de 2026." and "A ordem de 2027 não está mais nesta
    página."

**Size**: checked against the Guild's signals. Six criteria, one route, no new screen, no new folder
in `lib/`. Showing updates without the rules for confirmations would make an open one vanish, so no
part ships well alone. No split.

For Artificer:
- **Generalize, do not copy.** `SeasonPoller` and `useLiveSeason` keep their names, arguments and
  behaviour, over a shared core that takes the address, the reading of the body, "over", "same" and
  "which wins". `lib/draft/liveBoard.ts` and `lib/contracts/seasonState.ts` stay as they are.
- `StartDraft` returns nothing without years, which unmounts its open dialog and later reopens it.
  Keep the dialog in one place in the tree, as `UndoDraft` does.
- "Which wins", "over" and what changed are pure functions of `lib/draft/`, in new files.
- The route reuses `readFriend` and `readDraftState`, and must never be prerendered.
- The page gives the live part a new object each time, as `/seasons/[year]/draft` does.

**Existing files this feature is expected to alter**, besides new files and new tests:
- `app/page.tsx`; `hooks/seasonPoller.ts`, `hooks/useLiveSeason.ts`;
- in `components/draft/`: `StartDraft.tsx`, `UndoDraft.tsx`, `DraftSection.tsx`, `useDraftStart.ts`,
  `useDraftUndo.ts`, `useAnnouncement.ts`, `useUpdateFocus.ts`, `focusHeading.ts`, `LiveNotice.tsx`,
  and `useConfirmedAction.ts` only if needed, since picks share it.

**Likely conflicts with `captain-choice`**, kept to the least:

| File | This feature |
| --- | --- |
| `.quest-progress.json` | Touched by the coordinator only: this feature's entry |
| `docs/codemap.md` | Touched: `live-home` line, route line, `hooks/` row, "Updated" line |
| `docs/feature-backlog.md` | Touched: the status word of `live-home` |
| `lib/messages/messages.ts` | Touched: a few keys at the end of `live`; no text edited |
| `docs/accessibility.md` | Touched: one new section at the end |
| `app/readDraftState.ts` | Not touched: `readDraftState` already gives `draft` |
| `lib/draft/draftState.ts` | Not touched: `DraftState` is used as it is |
| `components/art/Icon.tsx` | Not touched: `resume` exists |

Owed to `docs/architecture.md` (Loremaster), not edited here: "API", `GET /api/home`; "Live
updates", that `/` asks too, and when it stops, in place of "Other pages load once".
