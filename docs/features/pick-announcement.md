# Pick announcement

## Context
The draft is the event the four friends share (`docs/quest-brief.md`, "Scope"), but since
`current-round-first` the last name of a round goes straight to the bottom of the page, where it is
easy to miss. This shows each new pick to the others in a dialog. It touches `components/draft/`,
`lib/draft/` and `lib/messages/`. No migration, no new request, and no change to the route.

## Scope
**On `/seasons/[year]/draft`**, when the page learns of a pick by another friend, a modal dialog,
the **announcement**, says who picked what and whose turn it is. One button, "Continuar", closes it.

| Part | Text (Caio, Ana and Pelé are examples) |
| --- | --- |
| One pick | Caio escolheu: Pelé |
| Several | Novas escolhas: and below it a list, one line as above for each, in turn order |
| The turn, someone else's | Agora é a vez de: Ana. |
| The turn, one's own | Agora é a sua vez! |
| After pick 20 | O draft terminou: cada um tem seus cinco nomes. |
| The button | Continuar |

- A friend with no name is "Amigo sem nome", as today. The turn is always the one on the page.
- "Continuar" and Escape close it. Pressing outside does nothing, and it never closes with time.
- It sends nothing. The page behind keeps updating as today.

**Which picks are new.** The page remembers how many picks this friend has been told of.
- **On loading**, all the picks on the page count as told: no announcement, also after a reload.
- **After that**, every pick beyond that number is new, however it arrives: an update, the first one
  after a hidden tab, a pause or a disconnection, or the page sent with the friend's own save.
- **One's own picks are never listed**, whether saved on this page or on another device. If only
  own picks are new, there is no announcement, and `status` says what it says today.
- Someone who is not a player is told of all four friends' picks.
- Closing the announcement counts everything then on the page as told.
- A draw is not a pick: a draft that appears, or replaces the one shown, opens no announcement, even
  if it already has picks. They count as told.

**What a friend has in hand.** The page has text to type only inside its dialogs, so:
- **With another dialog open** (list of names, pick confirmation, either step of a correction), the
  announcement waits. That dialog keeps its text, choice, message and focus. When it closes, one
  announcement has all the picks that waited. It does not come between a list and its confirmation.
  The pick list still closes by itself when its turn is saved elsewhere (`pick-from-list`).
- **With no dialog open**, it opens at once and takes the focus. Closing it gives the focus back.
- There are never two dialogs at once, and nothing scrolls because the announcement opened.

**While it is open**, it follows the page:

| What arrives | What happens |
| --- | --- |
| Another friend's pick | One more line, and the new turn; the focus stays on "Continuar" |
| An own pick, saved on another device | Only the turn changes |
| A correction, or a friend's new name | The line shows the new text, with nothing read out |
| Picks deleted by hand | Their lines go; with no line left, it closes |
| The draft is undone or replaced | It closes, and `status` says so, as today |

**The friend whose turn it is** reads "Agora é a sua vez!" and presses "Continuar" once; the focus
is then on "Escolher um nome". That one press is all that is added. While they choose, nobody else
can pick, so nothing interrupts them.

**Focus.** On opening, it is on "Continuar". On closing:
1. on one's own turn, "Escolher um nome"; the browser may scroll to it;
2. otherwise, where it was, or where the dialog that closed just before would have put it;
3. if that left the page, or focus was on nothing, the turn line, or the level 1 heading without a
   draft. Cases 2 and 3 do not scroll.

**Screen readers.** A pick is told by the announcement or by `status`, never by both.
- The dialog is named by "Caio escolheu: Pelé" or "Novas escolhas:", and described by the rest.
- A hidden polite live element inside the dialog, empty on opening, says only what arrives later,
  with today's sentences: "Ana escolheu Zico. Agora é a vez de: Duda." It has no `status` role.
- `status` says nothing while the announcement is open. On closing it says only what the dialog did
  not: a notice that appeared, or "Conexão recuperada."

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `live-draft-room`: new picks are said in `status`, or once a dialog closes | Only own picks are |
| `live-draft-room`: an update moves focus only if the focused element left | Also as above |
| `pick-from-list`, `correction-from-list`: one sentence after the dialog closes | As above |
| `current-round-first`: the same; focus on "Corrigir" as a correction closes | As above |
| `captain-choice`: the announcement of pick 20 does not change | Now in the dialog |

## Out of scope
- `/`, `/seasons/[year]` and `/names`: no announcement. `live-home` keeps its own `status`.
- `notifications`: any signal while the tab is hidden or the app is closed.
- Announcing draws, undos, corrections, captains or deaths in a dialog.
- Sounds, animations, photos in the dialog, or a way to turn it off.
- Picking from the announcement, or remembering across reloads or devices what was told.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. "By hand"
results go in `docs/accessibility.md`.

1. **The others see it.** When Caio saves "Pelé", an update opens on Duda's page a dialog with
   "Caio escolheu: Pelé" and "Agora é a vez de: Ana.", and on Ana's with "Agora é a sua vez!".
   Caio's page opens none, nor does his other device. Pick 20 gives the text of the table.
   "Continuar" and Escape each close it, and an update with the same content does not open it again.
2. **What is new.** Loading a page with 3 picks opens nothing. From 0 to 3 picks at once, Duda reads
   "Novas escolhas:" and two lines, Caio's and Ana's, without her own. The same holds for picks
   found on return to a hidden tab, after a pause and after a disconnection. A draw or a new draw
   with picks opens nothing.
3. **It waits.** With a pick confirmation or either step of a correction open, picks by others leave
   that dialog, its text and focus as they were, with one dialog on the page. Closing it, by
   "Voltar" or by saving, opens one announcement with all of them. Going from list to confirmation
   opens none.
   With the pick list open, an update with that turn saved elsewhere and a pick by the next friend
   closes the list as today, and then opens the announcement.
4. **The turn and the focus.** On opening, focus is on "Continuar". On Ana's turn, one press puts it
   on "Escolher um nome", which opens the list as today. Each case of "Focus" holds, with no scroll
   asked by the app in cases 2 and 3.
5. **It follows the page.** Each row of "While it is open" holds, with the same dialog element while
   it stays open and focus on "Continuar".
6. **Said once, and usable.** With an announcement, `status` does not say the pick, before or after
   closing. A pick that arrives while it is open is said once, in the dialog. A notice that is there
   on closing is said once. `<b>x</b>` in a name is shown as text. Automated accessibility tests
   pass with one line and with 15. By hand, at 360 px and 1280 px, with 60-character friends' names
   and 80-character picks without spaces: nothing scrolls sideways, and with 15 lines "Continuar"
   can be reached and seen. By hand, a screen reader says a pick once.

**Existing tests.** Those that draw the live page were read, not run; `PickSearch.test.tsx` and
`currentRound.test.tsx` were only searched. **These assertions change**, all in `components/draft/`:

| Test | What changes | What stays asserted |
| --- | --- | --- |
| `liveAnnouncements.test.tsx:119-121`, rows `:41-64, 95-106` | In the dialog | Once; no `<b>` |
| `liveAnnouncements.test.tsx:183` | Dialog with the two lines | Told once, on return |
| `liveAnnouncements.test.tsx:190` | Dialog with the line | Told once in Strict Mode |
| `liveAnnouncements.test.tsx:223` | Dialog with Zico and Elis | Own pick left out |
| `liveAnnouncements.test.tsx:255` | Dialog with Zico only, not Caio's Pelé | Silent until then |
| `liveAnnouncements.test.tsx:267-269` | Dialog with both; then `status`, the pause | Each once |
| `LiveDraft.test.tsx:121-123` | The end is said in the dialog | It is said; asking stops |
| `captainLink.test.tsx:40-43` | The same | The same news; the link |
| `correctionFromListLive.test.tsx:234` | Dialog with both picks | Silent until the close |
| `currentRoundLive.test.tsx:69` | Dialog with Bia's pick | Told once |
| `currentRoundLive.test.tsx:123, 143, 160` | "Continuar" first, then that focus | That focus |
| `currentRoundLive.test.tsx:171` | The announcement is open | The correction's dialog is closed |
| `liveFocus.test.tsx:91-92` | "Continuar" first, then the link | The link; no scroll |

By subject, a test missed above may change only if another friend's pick reaches the live draft page
in it, and only in where the pick is told, in which dialog is open, or by pressing "Continuar"
before looking at the focus.

The closest that hold unedited, and what they ask of the code:
- `LiveDraft.test.tsx:84-86, 116, 188, 224`: exact texts found once, so "Caio escolheu: Pelé" is one
  text, with no element of its own for the name, and "É a sua vez!" is never alone in the dialog;
- `LiveDraft.test.tsx:228-237`: a correction opened while an announcement is there, which no browser
  allows; the announcement is not drawn while another dialog is open;
- `LiveDraft.test.tsx:121` and `liveAnnouncements.test.tsx:199`: one `status` on the page;
- `liveAnnouncements.test.tsx:226-231`, `liveFocus.test.tsx:49`, `PickList.test.tsx:91-104, 160-166`
  and `liveDroppedCorrection.test.tsx:65-67, 172-185`: own picks from elsewhere open nothing;
- `liveCorrection.test.tsx:258-259`, `PickList.test.tsx:148-149`, `livePick.test.tsx:191-192`:
  `alert` is that of the page, so the announcement has no `alert` role;
- `correctionFromListLive.test.tsx:157-163` and `liveCorrection.test.tsx:272-278`: one dialog;
- `currentRound.test.tsx` and `DraftBoard.test.tsx`: no new heading;
- `draftStyles.test.tsx:62-72`: the list of focus rings, so "Continuar" uses `.button`;
- `lib/draft/describeChange.test.ts`: `describeChange` keeps its answers.

## Edge cases
- **The dialog opens as a friend is about to press something**: the press may close it unread, or do
  nothing. The name is on the page. Nothing can be saved by it.
- **Left open and unattended**: lines add up, to 15 for a player and 20 for someone who is not one.
  The dialog scrolls inside. The 30-minute pause comes as today, with its notice behind.
- **Bia picks 4 and 5 in a row**: the others get one line, then another; one dialog if still open.
- **A pick or correction left on its way after 10 seconds**: the announcement may open meanwhile. A
  late answer leaves it open and with the focus; its message is on the page behind.
- **Another friend signs in on this browser**: the lines become those for that friend; none, closed.
- **The browser's back button** shows an old page: its first update announces what was missing.
- **A lost session** goes to `/`, as today. **JavaScript off**: no updates, so no announcement.

## Open questions / assumptions
**Herald's defaults, all confirmed by the developer on 2026-12-26**, at this Brief's Checkpoint:
1. **A modal dialog**: it covers the page and must be closed, up to 15 times per friend in a draft.
   Set aside: a box at the foot of the page that blocks nothing, takes no focus and may go unseen.
2. **It waits for any other open dialog.** Set aside: opening on top of it.
3. **One dialog that grows**, listing every pick not yet told. Set aside: one dialog after another,
   or only the latest pick.
4. **On one's own turn, one press more**, and the focus goes to "Escolher um nome". Set aside: that
   button inside the announcement; or no announcement for who is on turn.
5. **Nothing on loading; everything missed on return** to the tab or after a pause or disconnection.
   Set aside: no announcement of picks made while away.
6. **Never one's own picks**, not even from another device. Set aside: showing them there.
7. **Pick 20 is announced too**, with the end of the draft. Set aside: a way to the captains in it.
8. **A correction changes the line silently; an undo or a new draw closes the dialog.** Set aside:
   keeping it open until pressed.
9. **Screen readers hear the dialog instead of `status`.** Set aside: both, which reads twice.
10. **Escape closes it; the focus goes back to where it was**, except on one's own turn.
11. **The draft page only.** Set aside: `/` too, which does not show names.
12. **The wording**, "Novas escolhas:", "Agora é a sua vez!" and "Continuar" included.

**Size**: six criteria, no new screen or route, at most one `lib/` file besides the texts: one pass.
Not split: without the waiting and focus rules, the dialog would damage what a friend is doing.

For Artificer:
- `lib/messages/messages.ts` is at its limit: new texts go in a file of their own, as
  `roundMessages.ts`. `useModal` and `.dialog` are there to reuse.
- Work the lines out from the board shown and the number told, instead of storing them.
- A closing dialog moves focus in an effect (`useFocusRequest`, `useConfirmedAction`). Open the
  announcement only after that move, or it takes the focus from "Continuar".
- `.dialog` does not break long words: the lines need `overflow-wrap`. Update `docs/codemap.md`.

For Sentinel: jsdom ignores that the page behind a modal is inert, and does not give focus back when
a dialog closes. Check both by hand too, in a browser.

Owed to `docs/architecture.md`: nothing. What was told lives only in the open page.
