# Current round first

## Context
The live draft is the event of the game (`docs/quest-brief.md`, "Scope"), but the page of
`draft-board` always lists rounds 1 to 5, so from round 2 on the one being played is further down.
This puts it first. It touches `components/draft/`, `lib/draft/` and `lib/messages/`. No migration,
no new request, and no change to the route.

## Scope
**On `/seasons/[year]/draft`**, the list of rounds has a new order, and each round says its state.
What is above the list (heading, turn line, messages, pick button, links) stays where it is.

**The order.** The **current round** is the one of the next turn: `ceil((picks + 1) / 4)`. It comes
first, then the rounds to come, then the finished ones, each group in ascending order. With 20 picks
there is no current round, and all five are finished.

| Picks saved | Current | Rounds, from top to bottom |
| --- | --- | --- |
| 0 to 3 | 1 | 1, 2, 3, 4, 5 |
| 4 to 7 | 2 | 2, 3, 4, 5, 1 |
| 8 to 11 | 3 | 3, 4, 5, 1, 2 |
| 12 to 15 | 4 | 4, 5, 1, 2, 3 |
| 16 to 19 | 5 | 5, 1, 2, 3, 4 |
| 20 | None | 1, 2, 3, 4, 5 |

- So each time a round ends, that round alone goes to the very bottom. This happens with its fourth
  pick, in the same update that shows the pick and the next turn.
- The order depends only on the number of picks. It is the same for the four friends, on loading and
  after an update, for a year in progress or past.
- The markup has the rounds in this order. The stylesheet does not reorder them (`order`,
  `*-reverse`), so the eye, the keyboard and a screen reader follow the same sequence.
- Inside a round nothing moves: turns stay in turn order, numbered 1 to 20 across the draft.

**The state of a round**, as visible text on its own line above the round's heading:

| Round | Label | Look |
| --- | --- | --- |
| Current | Rodada atual | A border in the `moon` color around the round, label included |
| To come | None | As today |
| Finished, during the draft | Rodada encerrada | As today, not dimmed |
| Finished, with 20 picks | None: the turn line says the draft is over | As today |

- The heading of the current round, and nothing else, has `aria-current="true"`, for who goes from
  heading to heading. Its name stays "Rodada 3", and the list keeps being named by it.
- Headings stay at level 2, one per round, with no heading over the groups. "Ordem inversa" stays
  beside the headings of rounds 2 and 4.
- Both labels are new texts in `lib/messages/`.

**What a friend has in hand.** The rules of `live-draft-room` hold when rounds move:
- **An open dialog**, of a pick or a correction, stays open and as it was, with its search, chosen
  name, message and focus. The rounds move behind it. When a correction closes, focus goes to
  "Corrigir" of that turn, wherever it now is; the browser may scroll to it, as this follows the
  friend's own action.
- **Focus on "Corrigir"** in a round that moves stays on that same button.
- **Scroll.** The app does not scroll because rounds moved, not even to show the focused button.
  As in `live-draft-room`, a shift of what is on screen is accepted.
- **Announcements** are the same, one per change. The move itself is not announced: "Agora é a vez
  de: Bia." is already said.
- A photo already replaced by its substitute, and a late message below a corrected name, go along
  with their turn.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `draft-board`: the five rounds are shown from 1 to 5 | Only with 0 to 3 picks, or with 20 |

## Out of scope
- `pick-announcement`: the dialog that tells the others of a pick, and anything else that makes a
  new name more noticeable.
- `/`, `/seasons/[year]` (`season-lists`, `scoreboard`, captains, deaths) and `/names`: unchanged.
- Hiding, folding or dimming finished rounds, or letting a friend choose the order.
- Highlighting the current turn inside its round, or the friend's own turns.
- Animating the move, following the scroll, or a fixed bar with the current round.
- What the page asks, when it asks, and which state wins: `live-draft-room`.

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia. "By hand"
results go in `docs/accessibility.md`.

1. **The order.** For each number of picks from 0 to 20, the round headings are, in the markup, in
   the order of the table. Each round keeps its own four turns, its `start` (1, 5, 9, 13 or 17) and
   the numbers drawn from it, and "Ordem inversa" is with rounds 2 and 4 only. No rule for the
   rounds in the stylesheet uses `order` or a reversed direction.
2. **The state is told in words.** With 0 to 19 picks, "Rodada atual" appears once, in the first
   round, whose heading is the only element of the board with `aria-current="true"`; "Rodada
   encerrada" appears in each finished round and no other. With 20 picks neither text nor
   `aria-current` appears. There is one level 1 heading and five of level 2, named "Rodada 1" to
   "Rodada 5".
3. **It follows the draft.** On an open page with 3 picks, an update with the fourth puts round 2
   first, with the label, and round 1 last, with its four names, with no reload. The announcement is
   the one of today, said once. The same holds for a pick made on this page, after which focus is on
   the turn line. From 19 to 20 picks, the order becomes 1 to 5 and no label is left.
4. **Nothing in hand is lost.** On an update from 3 to 4 picks:
   - Caio's focus on "Corrigir" of turn 1 is on the same button element after it, now in the last
     round; the app calls no scroll;
   - his open correction of turn 1 stays, first in the list with text in the search, then in the
     confirmation with a chosen name, with focus where it was. "Voltar" then puts focus on
     "Corrigir" of turn 1, and saving corrects turn 1;
   - with Bia's list of names or pick confirmation open for turn 4, and that turn saved on her other
     device, the dialog behaves exactly as today, and the rounds behind it are in the new order.
5. **Usable.** Automated accessibility tests pass on the board with 0, 4, 19 and 20 picks. By hand,
   at 360 px and 1280 px, with 60-character friends' names and 80-character picks without spaces:
   the bordered round is told from the others, nothing overlaps or scrolls sideways, and Tab goes
   down the page in the order seen. By hand, a screen reader says that the heading of the current
   round is the current one, and with high contrast forced the border still shows.

**Existing tests.** Those that draw the board or read its markup were read or searched, not run.
**These assertions change**, only in the order in which they expect turns:

| Test | What changes | What stays asserted |
| --- | --- | --- |
| `app/draftPicks.db.test.ts:54-56` | `turns` in page order | Every turn's owner and name |
| `components/draft/pickBoard.test.tsx:44-47, 72-81` | Turns found by number | Each name's turn |
| `components/draft/TurnCorrection.test.tsx:89` | 9 picks: 9, 1, 8 | The same three buttons |
| `app/pickCorrection.db.test.ts:66, 70-74` | Caio, 9 picks: 9, 1, 8 | The same three, with names |

By subject, a test missed above may change only if it takes the place of a turn or round on this
page from its position in the markup, with 4 to 19 picks. It then finds it by number, or expects the
new order; nothing else in it changes.

The closest that hold unedited, and what they ask of the code:
- `components/draft/DraftBoard.test.tsx:46-136`: no picks, so rounds 1 to 5. At `:113-128` nothing
  follows the headings of rounds 1, 3 and 5, so the label comes before the heading;
- `testing/draftBoard.harness.ts:39-58`: the heading, then at most "Ordem inversa", then the list;
- `components/draft/TurnCorrection.test.tsx:103`: the `<li>` has no attributes;
- `components/draft/draftStyles.test.tsx:37-77`: edges in `border-strong` or `moon`, and four rings;
- `components/draft/liveFocus.test.tsx`: every case has fewer than 4 picks;
- `lib/draft/turnPosition.test.ts`: `draftRounds()` keeps answering rounds 1 to 5.

## Edge cases
- **Several picks arrive at once**, for example from 3 to 9: the page goes straight to the order of
  9 picks, with two rounds moved.
- **Picks deleted by hand** (setup guide): fewer picks, so the order goes back by the same table.
- **The draft is undone**: "no draft", as today. A new draw starts again from round 1.
- **The last friend of a round opens the next**: Bia picks turn 4 and is on turn 5. Her new name
  goes to the bottom with round 1, and round 2, with her turn first, comes to the top.
- **A friend is reading round 1 when it ends**: it leaves for the bottom, and other rounds take its
  place on the screen.
- **A late message below a corrected name moves with its round**: a screen reader may say it again.
  So may the focused button. Accepted.
- **Disconnected or paused**: the order is that of the picks on the page, until the next update.
- **JavaScript off**: the order and labels are right as loaded.
- **Rollback to the previous version**: nothing stored changes; the rounds are again 1 to 5.

## Open questions / assumptions
**Herald's defaults, for the developer to confirm at this Brief's Checkpoint:**
1. **"At the top" is the top of the list of rounds**, below the turn line, the pick button and the
   links. Set aside: above them, which pushes the pick button below four turns on a phone.
2. **Finished rounds in ascending order**, so the one that just ended is the last thing on the page,
   and the finished draft reads 1 to 5. Set aside: the most recent first, which keeps the latest
   names nearer the top.
3. **A round leaves the top with its fourth pick**, at once. So the last name of a round goes
   straight to the bottom, and until `pick-announcement` exists only screen readers are told of it.
   Set aside: keeping the round on top until the first pick of the next.
4. **With the draft over, rounds 1 to 5 with no labels.** Set aside: 5 to 1, or "Rodada encerrada"
   on all five.
5. **Before any pick, round 1 is already "Rodada atual".** Set aside: no highlight until a pick.
6. **Finished rounds carry a label each**, with no heading over the group. Set aside: no label; or a
   heading "Rodadas encerradas", which would lower the rounds to level 3.
7. **The highlight is a border and the label**, with no fill and without dimming the others. Set
   aside: a filled box.
8. **The move is not announced and not animated.** Set aside: adding "Começou a rodada 2." to the
   announcement.
9. **The wording**: "Rodada atual" and "Rodada encerrada".

**Size**: five criteria, no new screen, route or `lib/` module: one pass. The order and the
highlight are not split, since moving rounds without saying why would confuse.

For Artificer:
- The order and state as a pure function beside `draftRounds()` in `lib/draft/turnPosition.ts`,
  which stays as it is. Keep `key={round.number}` and one parent for the five rounds, so that they
  move instead of being made again.
- React gives focus back to an element it moved, and restores the scroll of what contains it
  (`node_modules/react-dom`, read, not tried in a browser). `useUpdateFocus` acts only on an element
  that left the page. Add code of our own only if a test or a browser shows the need.
- `.part` is shared with other pages: give the current round a class of its own, with a border that
  cannot be taken for the focus ring. Update `docs/codemap.md`.

For Sentinel: React's own call to `focus()` on a moved button has no `preventScroll`, so a spy like
the one in `liveFocus.test.tsx:32-40` sees it. It is not a scroll by the app; check the scroll by
hand, in a browser.

Owed to `docs/architecture.md`: nothing. "Whose turn it is, the round" is already computed there
from the number of picks and never stored.
