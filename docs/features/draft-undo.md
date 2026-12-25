# Draft undo

## Context
A mistaken start would spoil the year's one draft, the heart of `docs/quest-brief.md`. This feature
lets a friend undo it on `/`, back to where `draft-order` begins. It touches `app/`,
`components/draft/`, `components/art/`, `lib/draft/`, `lib/db/`, `lib/messages/` and
`docs/setup-guide.md`. It needs no migration.

## Scope
**On `/`, signed in**, the order of a started draft gains an undo button, below the numbered list.
Any friend who can see the order can:
1. press the button;
2. read a confirmation that names the year and says what is lost;
3. confirm, or go back. Nothing is deleted before the confirmation.

The server checks the friend and the draft again, then deletes the season and its four players. The
friend sees the result without reloading; the others see it when they reload `/`.

**Which draft.** Only the one whose order `/` shows. What `/` shows next follows the year rules of
`draft-order`, which do not change:

| Order shown before | The other year | Order shown after | Years that can be started |
| --- | --- | --- | --- |
| Suggested year's | Not started | None | Both, suggested preselected |
| Suggested year's | Started | Other year's | Suggested only |
| Other year's | (the suggested one is not started) | None | Both, suggested preselected |

If one of the four listed friends has no record, the "someone missing" text takes the place of the
start, as in `draft-order`.

**That draft and no other.** A year can now have one draft, lose it and get another, so the year
alone does not say which draft a page was showing. The order sent to the screen gains `startedAt`,
the season's `created_at` in ISO format with milliseconds. The undo sends back `year` and
`startedAt`, and the server deletes only a season that matches both, in one database statement. It
is a moment, not a record `id`, which still never reaches the browser.

**The answer** holds only `problem`:

| `problem` | When | What the friend sees |
| --- | --- | --- |
| `null` | Undone now, or already undone and not started again | The page as it is now |
| `replaced` | That draft was undone and the year has a newer one | The new order and a message |
| `failed` | Refused, or the database failed | A message, if that year's order is still shown |

The server decides in this sequence:
1. Not signed in, or no longer listed: `null`, deleting nothing; `/` then shows the sign-in page.
2. A malformed request, or a year that is neither the current nor the next one: `failed`.
3. That year has no draft: `null`.
4. That year has a draft, but `/` would show another one at that moment: `failed`.
5. The stored draft has another `startedAt`: `replaced`.
6. The deletion. If it finds nothing, because another request came first, the server looks again:
   `replaced` if the year has a draft, otherwise `null`.

**Interface text**, in `lib/messages/`; 2027 is an example:

| Where | Text |
| --- | --- |
| Undo button | Desfazer o sorteio de 2027 |
| Confirmation, first sentence | Desfazer o sorteio de 2027? |
| Confirmation, second sentence | A ordem será apagada para os quatro. Um novo sorteio dará outra. |
| Confirmation, third sentence | Desfaça apenas se o sorteio foi feito por engano. |
| Confirmation buttons | Sim, desfazer / Voltar |
| `failed` | Não foi possível desfazer o sorteio. Tente novamente. |
| `replaced` | O sorteio que você viu já foi desfeito. Esta ordem é de um novo sorteio. |

The messages appear by the undo button, with the role `alert`. The undo button has the secondary
style. It and "Sim, desfazer" get one new icon, a back arrow, named `undo` in the `Icon` wrapper.

**"Only while it has no picks".** No picks are stored yet, so every draft that `/` shows can be
undone. This feature adds no table, column, check or text about picks. It does guarantee what
`draft-picks` needs: the season is deleted by one statement, with nothing deleted by hand before it,
so a record that blocks the deletion leaves the whole draft in place and the answer is `failed`.

**Statements of `draft-order` this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| "The app never deletes a season" | It does, through this undo only |
| The order of a year "never changes" | It never changes while its draft exists |
| All four see the same order "on every later load" | Until that draft is undone |
| What the screen is given | The order also has `startedAt` |
| "Until it is ready, a mistaken start stays" | It is ready |
| The start's warning, "[...] não será sorteada de novo." | The new second sentence below |

**The start's confirmation** gets a new second sentence: "A ordem vale para os quatro. Só desfaça o
sorteio se for engano." The old one stops being true once a draw can be undone.

Years, players and positions are still never edited. Later features must not take the year as proof
that it is still the same draft; `startedAt` tells two drafts of one year apart.

**Setup guide**: "Repeat a test draft" now starts with the undo button. The SQL steps and their
warnings stay, for a draft that `/` does not show. The sentence saying the app cannot undo goes.

## Out of scope
- `draft-picks`: a pick blocks the deletion of its season (never a cascade); `/` stops offering the
  undo once there is a pick; what a friend reads if a pick arrives first; a test of that race.
- `live-draft-room`: the order disappearing from the other screens without a reload.
- `draft-board`: whether its page also offers the undo, and what it shows after one.
- Restoring an undone draft, or drawing the same order again.
- Limiting, counting or showing undos, or showing who undid a draft.
- Undoing a draft that `/` does not show, such as one of an earlier year.
- An API route: a server action, as for the start.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda. Tests of stored records use the disposable Postgres. "By hand"
results go in `docs/accessibility.md`.

1. **Offered with the order.** Whenever `/` shows an order, it shows one undo button naming that
   year, to each of the four, whoever started the draft. With no order there is no undo button.
2. **Confirm, then undo.** Ana started 2027. Bia presses the undo button: the confirmation names
   2027 and nothing is deleted. "Voltar" and Escape close it, deleting nothing. "Sim, desfazer"
   deletes that season and its four players; the four `users` records and any other season stay.
   For each row of the first table, `/` then shows that order and offers those years, to all four.
   Starting 2027 again works and saves a season with a later `startedAt`.
3. **Never a newer draft.** Ana and Bia have the same draft of 2027 on screen.
   - Both undo it at once: it is deleted once, and both get `null`.
   - Ana undoes it, then Bia confirms: nothing changes, and Bia gets `null`.
   - Ana undoes it and starts 2027 again, then Bia confirms: the new season and its players are
     unchanged, and Bia gets `replaced`. A test also holds Bia's deletion back, after her request
     has passed its checks, until the new draft is saved, with the same result.
4. **Refused, deleting nothing.** `null` to someone not signed in or no longer listed. `failed` for
   a stored season that `/` would not show at that moment; for a year that is neither the current
   nor the next; for a `year` or `startedAt` that is missing, repeated, malformed or not text; and
   for something that is not a form.
5. **Failures and waiting.** If the database refuses the deletion or fails, the season and its four
   players all remain, the answer is `failed`, and the message appears by the undo button with focus
   on that button. A call that never reaches the server shows the same message. While an undo is on
   its way it is sent only once, and the confirmation holds for 10 seconds, as for a start.
6. **Private and usable.** What the server sends for `/`, and each of the three answers, holds no
   email and no record `id`. The log lines are those of "Edge cases". The confirmation opens with
   focus on "Voltar" and returns it to the undo button when closed. After an undo, focus is on the
   heading "Sorteio da ordem". Automated accessibility tests pass with the order and its button, the
   confirmation and both messages. By hand, by keyboard, at 360 px and 1280 px: nothing overlaps or
   scrolls sideways.

**Existing tests.** One assertion changes: `components/draft/ConfirmDraft.test.tsx:9`, the start's
second sentence, to its new text. Setup only, because the order gains `startedAt` and
`DraftSection` gains a second action:
- `components/draft/DraftSection.test.tsx:25, 44, 109`;
- `components/draft/StartDraft.test.tsx:20-23, 54-60`;
- `components/draft/StartDraftPending.test.tsx:14-17, 70`.

Every other assertion holds unedited, including these, which are the closest to the change:
- `components/draft/DraftSection.test.tsx:99, 125-129, 144`: no "Sortear" button beside a lone
  order, no new heading, and the list before "Sair";
- `components/draft/DraftSection.test.tsx:165-166`: four controls while there is no order;
- `components/draft/StartDraft.test.tsx:220-236` and `StartDraftPending.test.tsx:121-126, 149-167`:
  where focus goes after a start;
- `components/draft/ConfirmDraft.test.tsx`, except line 9: the start's question and waiting, with
  the props it has today;
- `components/draft/draftStyles.test.tsx:67-72`: the four focus rings, so the new buttons use the
  existing `.button` and `.secondary`;
- `app/draftPrivacy.db.test.ts:71-73, 79-81`: `order` stays the first field of the state, no `@`, no
  `id`, and the answer to a start holds only `failed`;
- `app/draftOrder.db.test.ts:172-177, 195-203` and `app/draftStartRefusals.db.test.ts:114-123`: the
  stored order, the log of a start, and a stale start that changes nothing;
- `app/draftUnavailable.test.ts:63-117`: its stand-in for the queries needs no deletion;
- `lib/db/seasons.db.test.ts:67, 185-192, 214-226`: no `id` in what is read, the deletion of the
  players, and the guide's `DELETE`, still the first such statement in the guide;
- `components/art/iconEntryPoint.test.tsx:221-222`: every icon name is used, as a literal;
- `app/page.test.tsx`: its stand-in has no order, so no new button.

## Edge cases
- **A double tap, two tabs, or a retry after a lost answer**: like two friends undoing at once. The
  retry after an undo that did work gets `null`, or `replaced` if the year was started again.
- **`failed`, but the draft was deleted**: possible when the answer from the database is lost. A new
  attempt then shows the current page.
- **An undo and a start of the same year at once**: the year ends with one whole draft or none,
  never a season without its players. The starter may see the start again, or its failure message;
  trying again works.
- **A start confirmed on a page older than the undo**: a new draft with a new order. The server
  cannot tell it from an intended start.
- **1 December, only the current year started**: its order stays, with its undo button, above the
  start of next year. Each acts on its own year.
- **1 December, both years started**: `/` moves to next year's order. An undo of the current year
  still open on a page is refused. As its order is no longer shown, there is no message.
  Focus goes to the heading of the order that is shown, never to its undo button (added with the
  developer's approval at the Warden Checkpoint, 2026-12-25).
- **1 January**: last year's order leaves `/`, so it can no longer be undone. A confirmation left
  open across midnight in São Paulo is refused the same way. Next year's draft, now the current
  year's, keeps its undo button.
- **The page changes under an open confirmation**, as when a start of another year is answered: the
  confirmation keeps the draft it opened with, year and `startedAt` both.
- **The confirmation closed with the undo on its way**: the undo button stays focusable but
  unavailable until the answer. The answer moves focus only if it was lost. If no answer ever comes,
  the friend reloads.
- **The result leaves no undo button**: focus goes to "Sorteio da ordem", or else to the heading of
  the order that is shown.
- **The message**: pressing the undo button again, or a reload, removes it.
- **A friend replaced in `ALLOWED_EMAILS` after the start**: the new friend sees the order, so they
  can undo it. A new start then includes them, once they have a record. The one who left
  cannot undo.
- **Signed out, or removed from the list, before confirming**: refused; `/` shows the sign-in page.
- **Database unavailable when the page loads**: the existing unavailable page, with no undo.
- **JavaScript off**: the button appears but does nothing, like the start.
- **Logs**: `draft_undone` (info), with the friend's `id`, the season's `id` and the year;
  `draft_undo_refused` (warning), with the friend's `id` and a reason; `draft_undo_failed` (error),
  with the error code and what is known of the friend's `id` and the year. Never a name, an email or
  the text sent. An undo that finds the draft gone or replaced logs nothing, like a stale start.
- **Rollback to the previous version**: nothing stored changes shape; only the button goes.

## Open questions / assumptions
**Herald's defaults, confirmed by the developer on 2026-12-25** at this Brief's Checkpoint, with one
change, in 7:
1. **Who can undo**: any friend on the list, as for the start. Set aside: only the starter, which
   leaves nobody if that friend leaves the list, and needs the page to say who started; the
   agreement of a second friend.
2. **Rerolling is possible, and the app does not prevent it.** Undoing and starting again gives a
   new random order, and the others may not notice. The confirmation asks to undo only a mistake,
   and the log records who did it; the friends, on Discord, judge the rest. Set aside: keeping the
   undone order for the next start of that year; showing on `/` that a draw was undone; a limit in
   time or number. The first two need stored data, so a migration, and make the feature larger.
3. **Only the draft shown on `/`.** Set aside: any stored year.
4. **Deleted for good**, leaving only a log line. Set aside: marking the season as undone and
   keeping it, which every later query would have to respect.
5. **`startedAt` tells the drafts apart.** Set aside: a random key in a new column, which needs a
   migration; comparing the order, which matches by chance once in 24.
6. **A message when a newer draft exists.** Without it, the friend would see an order still there,
   think the undo had failed and undo the new one. Set aside: saying nothing, as a stale start does.
7. **The start's warning changes** (the developer's choice): "A ordem vale para os quatro. Só
   desfaça o sorteio se for engano." Set aside: keeping "não será sorteada de novo", which
   discourages rerolling but is no longer the whole truth.
8. **The SQL steps stay in the setup guide**, as a fallback. Set aside: removing them, together with
   the test in `lib/db/seasons.db.test.ts:214-226`.
9. **The wording above**, the secondary style, and a back arrow as the icon.
10. **No message after a successful undo**: the start section returns, with focus on its heading.
    Set aside: "Sorteio desfeito."

**Size**: checked against the Guild's signals. Six criteria, no new module, screen or route, and no
part that is useful alone, so there is no split.

For Artificer:
- `StartDraft` outlives the start it makes. The undo needs the same: `DraftOrder` leaves the page
  when it works, yet focus and the answer must still be handled.
- `ConfirmDraft`, `useModal` and `useDraftStart` hold the behavior of waiting, closing and focus.
  Share it instead of copying it, with their tests unedited.
- The undo's shown-year check reuses `planDraft`. `lib/draft/` stays pure.
- The installed icon set has `Undo2`. Update `docs/codemap.md`.

For Sentinel: check whether `created_at` comes from the tests' fake clock. If so, move the clock
between two starts of one year, or both drafts share one `startedAt`. A trigger that refuses the
deletion can stand in for a pick, as `app/draftStartRefusals.db.test.ts:208-228` does for a start.

Owed to other documents, not edited here:
- `docs/architecture.md` (Loremaster): in "Draft integrity", "then never changed" and the undo; in
  "Decisions that may need revisiting", the row on the mistaken start.
- `draft-picks` in the backlog: it now also owes the first item of "Out of scope". Turns, duplicates
  and spelling corrections already look like more than one Artificer pass, so Herald suggests moving
  the corrections to an entry of their own, `pick-correction`. The developer decides.
