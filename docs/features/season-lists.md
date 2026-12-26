# Season lists

## Context
Today the friends look up the lists in a WhatsApp group description. `/seasons/[year]`, opened by
`captain-choice`, becomes the place for that: all four lists side by side, captains marked
(`docs/quest-brief.md`, criteria 11, 13 and 14). It touches `app/`, `components/draft/`,
`components/lists/` (new), `components/auth/`, `lib/draft/`, `lib/messages/`, `styles/` and
`testing/`. No migration, no new query, no new address.

## Scope
**On `/seasons/[year]`, with 20 picks**, whoever may open the page sees "As quatro listas", in place
of "Capitães dos quatro". There is one list per player, in draft order. Each has:
- the friend's picture and name;
- the state of the captain, when there is something to say (table below);
- the friend's five names, in turn order, never reordered, as saved now, corrections included.

**Who sees a captain.** The table of `captain-choice` binds this page and the server still applies
it. The names themselves are no secret: the draft page already shows all 20.

| Who is looking | That friend has a captain | That friend has none |
| --- | --- | --- |
| A player who has not chosen yet | "Já escolheu", and no name is marked | "Ainda não escolheu" |
| A player who has chosen | The captain's name is marked | "Ainda não escolheu" |
| Someone who is not a player | The captain's name is marked | "Ainda não escolheu" |

Beside five names, "Já escolheu" alone would be unclear, so the label "Capitão:" comes before both
states.

**The mark** is the crown (`captain` in `Icon`) and the word "Capitão" beside the name, so it never
depends on color or on the icon alone.

**What the server sends.** To a player who has not chosen, it is identical whichever of their names
the others chose. The lists carry names only: no turn number, record `id` or email. The turn numbers
sent are still only those of one's own five names, and only until the choice.

**The choice of captain does not change.** "Seu capitão" stays above the lists, with the five names
and "Escolher" before the choice, and the captain after it. The confirmation, answers, messages and
focus are those of `captain-choice`. One's own names thus appear there and in one's own list.

**Side by side.** The lists take as many equal columns as fit, from one to four, each at least
240 px wide. They read left to right, then down, in draft order.

| Screen | What happens |
| --- | --- |
| 360 px | One column: the four lists one below the other, each the full width |
| 1280 px | Four columns in one row, within a content width of up to 1120 px |
| In between | Two or three columns; the remaining lists go to the next row |

With the lists on it, the page's content is up to 1120 px wide and starts at the same left edge.
"Seu capitão" stays at most 480 px wide, as today. The page's views without lists, and all other
pages, keep the 480 px column. Nothing scrolls sideways at any width.

**The other cases of the page** (no valid year, no draft, not over, unavailable, signed out) stay as
in `captain-choice`, except for the heading. Before pick 20 there are no lists here: the page says
that the draft is not over and links to it. The page still loads once and does not poll.

**The way in from `/`.** Under "Abrir o draft de 2027", the order gains a second link, to
`/seasons/2027`, once that draft has a pick. It has the secondary button look, with the crown.
- It uses `hasPicks`, which `/` already receives, so it appears by itself at the first pick. It is
  not announced, and the route and polling of `/` do not change.
- Until pick 20 it leads to the "not over" view.
- It names the year of the order shown, and goes when that order goes.

**Interface text**, in `lib/messages/`; 2027 is an example. Every other text stays:

| Where | Was | Becomes |
| --- | --- | --- |
| Level 1 heading; draft page's link; new link | Capitães de 2027 | Listas e capitães de 2027 |
| Heading without a valid year | Capitães | Listas e capitães |
| Tab title | Capitães · subiualombet | Listas e capitães · subiualombet |
| Heading of the four | Capitães dos quatro | As quatro listas |
| Label before a state | None | Capitão: |
| Mark beside a name | None | Capitão |

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `captain-choice`: the page shows only one's own five names, and only until the choice | All 20 |
| `captain-choice`: for a player who has not chosen, no captain's name is sent | No sign of which |
| `captain-choice`: the texts above | As above |
| `draft-board`, `live-home`: the order on `/` has one link | Two, once there is a pick |

## Out of scope
- `captain-choice` (done): how a captain is chosen, saved and refused, and who may see it.
- `pick-correction` (done): correcting from this page; that stays on the draft page.
- `death-record`, `scoreboard`: who has died, points, and any place prepared for them.
- `season-history`: a way in to years `/` no longer shows. Their addresses keep working.
- `scoreboard-image`: any image. Also a button that copies the lists as text for WhatsApp.
- Lists filling up during the draft, which `live-draft-room` shows; captains appearing live.
- Returning to this page after signing in from its address: sign-in still ends at `/`.
- Sorting, filtering, printing, or marking one's own list as "yours".

## Acceptance criteria
Friends are Ana, Bia, Caio and Duda; the stored order of 2027 is Caio, Ana, Duda, Bia, so Caio's
turns are 1, 8, 9, 16 and 17. Tests of stored records use the disposable Postgres. "By hand" results
go in `docs/accessibility.md`.

1. **Four lists.** With 20 picks, Caio, Ana, and Eva, who replaced Bia after the draw, each see four
   lists, headed Caio, Ana, Duda, Bia. Each has its owner's five names in turn order, and each of
   the 20 names is in exactly one list. A name corrected on the draft page shows corrected on the
   next load. With 0 or 19 picks there is no list and no picked name on the page.
2. **Captains marked, and no hint.** Each cell of "Who sees a captain" holds. With Ana's and Duda's
   captains saved, Caio, before choosing, sees no mark in any list; all that the server sends him is
   identical whether Ana's captain is turn 2 or turn 18. After he chooses turn 1, exactly three
   names are marked: his, Ana's and Duda's. With all four chosen, there is one mark in each list.
3. **The choice still works.** The tests of `captain-choice` pass, with only the changes listed
   below. "Escolher" is only on the five names under "Seu capitão". After a choice, focus lands on
   the captain's line there, and the lists show the marks without a manual reload.
4. **Side by side.** By hand, before and after the choice, with 80-character names without spaces:
   one column at 360 px, four in one row at 1280 px, two at 640 px; no overlap and no sideways
   scroll. The views without lists look as before, but for the heading. A test pins the declared
   minimum of 240 px, and that a column can shrink below it on a narrower screen.
5. **The way in.** `/` with a pick in the shown order has "Abrir o draft de 2027", then "Listas e
   capitães de 2027", to `/seasons/2027`; with no pick, or no order, the second is absent. An update
   that brings the first pick shows it with no reload. The draft page's link, with 20 picks only,
   has the new text.
6. **Private and usable.** What the server sends for the page holds no email, record `id` or
   `normalized_name`, and `/` still receives no picked name. Each friend's name is a level 3 heading
   under "As quatro listas", and "Capitão" is text next to the marked name. Automated accessibility
   tests pass on the lists before the choice, after it and for someone who is not a player, and on
   `/` with both links. By keyboard, both links work with a visible focus ring.

**Existing assertions this feature changes.** Read, not run. "Text" is the "Interface text" table.

| File and line | Now | Justified by | What stays asserted |
| --- | --- | --- | --- |
| `components/draft/CaptainRoom.test.tsx:46, 52, 58, 77, 80` | Headings | Text | The new ones |
| Same, `:37-40, 83-88, 98-99, 109` | One line per friend | Criterion 2 | Each state or mark |
| Same, `:89` | "Famoso 2" is absent | Criterion 2 | It is there, unmarked |
| `components/draft/captainLink.test.tsx:18` | Link's name | Text | The rest of the file |
| `app/captainPageYear.test.tsx:52, 63` | Heading | Text | The new one |
| `app/captainPageUnavailable.test.ts:31, 45` | Old text absent; tab | Text | Same, new texts |
| `app/captainPage.db.test.ts:81, 94, 106, 130, 254` | Headings, link | Text | The new ones |
| Same, `:208, 262` | Old text is absent | Text | The new text is absent |
| Same, `:139-143` | Only one's own names | Criterion 1 | All 20; `:132` keeps the buttons |
| `app/captainPrivacy.db.test.ts:63-64` | Two captains absent | Criterion 2 | Both there, unmarked |
| Same, `:96, 128` | Heading; "Capit" | Text | The new ones |
| `lib/draft/captain.test.ts:58-61` | Others' names absent | Criterion 2 | Same view, any choice |

The absences at `captainPage.db.test.ts:208, 262` and `captainPageUnavailable.test.ts:31` would pass
with the old text even if broken, so they must take the new one.

**Setup**: `readCaptains` in `testing/captain.harness.ts:156-171` reads the old heading and a flat
list. It keeps its shape: `friends` gives each friend and the captain's name or the state, without
the label. The lists get a reader of their own.

**The closest that must hold unedited**:
- `app/captainPrivacy.db.test.ts:71-78`, the same page whichever name Ana chose, the main guard of
  the rule; `:65-68`, no turn or `id` of another's captain; `:49-57, 80-89, 99-104`;
- `app/captainPage.db.test.ts:132-137, 147-153, 155-160`: buttons, states, own captain, query;
- `components/draft/captainFlows.test.tsx` and `OwnCaptainSection.test.tsx`: whole files;
- `components/draft/CaptainRoom.test.tsx:62-71`: no list, button or level 2 heading without lists;
  `:124-130`: each friend's name appears once;
- `components/draft/captainStyles.test.tsx:58-82`: one focus ring; `.said`, `.name` and `.chosen`
  stay in that sheet, so the lists' styles go in a sheet of their own, with the same checks;
- `lib/draft/captain.test.ts:30-35, 50-57, 65-92`: `player`, `chosen`, `captain` and `waiting`;
- `components/draft/boardLink.test.tsx:49-58, 69-84`: one link on `/`, with no pick;
- `components/draft/draftUndoPicked.test.tsx:74-91`: the message below the link to the draft;
- `components/draft/liveHomeFocus.test.tsx:46`: one link starting with "Abrir o draft";
- `app/draftPickPrivacy.db.test.ts:71-80`: no picked name on `/`; `app/api/home/route.db.test.ts`;
- `components/auth/authViews.test.tsx`, `illustrationPlacement.test.tsx` and
  `app/draftBoardPage.test.tsx:74-85`: the look of the other pages.

## Edge cases
- **A long name without spaces** breaks inside its column; the mark stays beside or below it.
- **Enlarged text or zoom**: fewer columns fit, down to one. Nothing is cut.
- **A friend with no name, or two with the same one**: "Amigo sem nome", and the picture.
- **A friend no longer in `ALLOWED_EMAILS`** keeps their list, with the neutral picture. Their
  replacement sees all lists, as someone who is not a player.
- **Text such as `<b>x</b>`** in a name is text.
- **Another friend chooses while the page is open**: seen on a reload, as the page says.
- **A deletion by hand between the page's two reads**: the unavailable view, as today.
- **December, once 2028 is drawn, and from 1 January**: `/` no longer shows 2027, so both its links
  go. `/seasons/2027` keeps working.
- **JavaScript off**: lists, marks and links work; "Escolher" does nothing.
- **Logs**: none are added.

## Open questions / assumptions
**For the developer to confirm at the Checkpoint**, each with Herald's default:
1. **A link on `/`.** Default: yes, from the first pick on; during the draft it leads to "O draft
   ainda não terminou". Set aside: only after pick 20, which changes what `/` receives and when it
   stops asking; or no link, leaving the lists two taps away.
2. **The page's name.** Default: "Listas e capitães de 2027", on the page and both links. Set aside:
   "Listas de 2027", which hides that the captain is chosen there; keeping "Capitães de 2027".
3. **On a phone, one list below the other.** Default: yes, so names stay readable. Set aside: two
   narrow columns, or swiping sideways, which criterion 13 of the Quest Brief rules out.
4. **Last year's lists.** Default: they leave `/` as described in "Edge cases", though deaths until
   31 December still count, and `season-history` brings a way back. Until then, keep the address.
   Set aside: a permanent link to the current year's lists, which needs one more read on `/`.
5. **A note on criterion 11 of the Quest Brief** ("Every friend can see all four lists, with each
   captain marked"). Default: add "once they have chosen their own". `captain-choice` proposed it
   and it was never written. Herald edits the Quest Brief only if the developer agrees.

**Assumed, no answer needed**: no button to copy the lists into WhatsApp, since the page replaces
that text; the friends can paste the page's address there, and only the four can open it.

**Size**: six criteria, no new screen and no new `lib/` module. The link on `/` could ship alone,
but it is one element and is what makes the page replace the group description. No split.

For Artificer:
- Extend `overView` in `lib/draft/captain.ts`: each friend gains `names`. `captain` stays null under
  the hiding rule. Names are unique within a draft, so the mark can compare them.
- The lists replace `FriendCaptains.tsx`, in `components/lists/`, the folder the codemap planned.
- `testing/cssRules.ts` refuses at-rules. A grid with a minimum column width needs no media query;
  it gives one to four columns. The two new widths are entries in `sizing`.
- `NightView` gets an optional wide form; its default output must not change.

**Files expected to change**, besides new ones and the tests above: `app/seasons/[year]/page.tsx`;
`lib/draft/captain.ts`; `lib/messages/messages.ts`; `styles/tokens.ts`; in `components/draft/`,
`CaptainRoom.tsx`, `FriendCaptains.tsx` (removed), `DraftOrder.tsx`, `DraftSection.tsx`,
`CaptainLink.tsx` if shared; in `components/auth/`, `NightView.tsx`, `authViews.module.css`;
`testing/captain.harness.ts`; `docs/codemap.md`, `docs/accessibility.md`, `docs/feature-backlog.md`.

Owed to `docs/architecture.md` (Loremaster): "Live updates" says other pages refresh when the tab
regains focus, and this one does not; and what the earlier Briefs list at their ends.
