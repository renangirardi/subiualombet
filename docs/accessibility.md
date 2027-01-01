# Accessibility

Baseline: WCAG AA, as defined in `guilds/ux-frontend.md`, "Accessibility baseline (WCAG AA)".

## Automated audit history

| Date | Routes | Score | Where |
| --- | --- | --- | --- |
| 2026-12-23 | `/` (scaffold placeholder) | 100 | Local Lighthouse run, `next start` |
| 2026-12-26 | `/`, signed out | 100 | Lighthouse on production |
| 2026-12-26 | `/`, signed out and signed in | 100 | Local Lighthouse, `next start`, made-up data |
| 2026-12-26 | `/seasons/2027/draft`, `/seasons/2027` | 100 | Local Lighthouse, `next start`, made-up data |
| 2026-12-26 | `/`, signed out | 100 | Lighthouse on production, after promoting `1bf5a1c` |
| 2026-12-26 | `/` (signed out and in), `/names` | 100 | Local Lighthouse, `next start` of `1bf5a1c`, made-up data |
| 2026-12-26 | `/seasons/2027/draft` (mid-draft, finished), `/seasons/2027` | 100 | As above |
| 2026-12-26 | `/seasons/2026`, with listed and unlisted deaths and the scoreboard | 100 | As above |
| 2026-12-27 | `/`, signed out and signed in | 100 | Local Lighthouse 12, `next start` of `2cf34e3`, made-up data |
| 2026-12-27 | Draft page: 5 picks (round 2 first, round 1 last) and finished | 100 | As above |
| 2026-12-27 | Announcement: one pick, several, 15 lines with the draft's end | 100 | As above, snapshot mode |
| 2026-12-27 | Announcement with a loaded photo, 360 px only | 100 | As above, snapshot mode |

On 2026-12-26, axe (WCAG 2.x A and AA) on the signed-in pages of the local build, with no draft,
mid-draft and with the draft finished, found 0 violations. It could not decide color contrast.

On the local build of `1bf5a1c`, axe on the pages of the last three rows and their dialogs found 0
violations. It could not decide color contrast.

Not checked at that ship: signed-in pages on production, a real phone, Safari, Firefox and a screen
reader.

On the local build of `2cf34e3`, from a clean clone, axe (WCAG 2.0 to 2.2, A and AA) on the pages and
dialogs of the 2026-12-27 rows found 0 violations. It could not decide color contrast on these views.
The audits ran at 360 and 1280 px unless a row says otherwise.

The dialog was also used on that build in Chromium, the friends in separate browser contexts. Focus
starts on "Continuar" and Escape closes the dialog. Focus then goes to "Escolher um nome" on one's own
turn, else to the turn line. There were no console errors beyond the expected ones.

Seen there, and by design:

- With 15 lines at 360x780 the dialog opens at its top, so the latest pick is below the fold.
- A correction left open while the round completes scrolls the page to the bottom when closed.

Not checked at that ship: a screen reader (a pick said once included), a real phone, Safari, Firefox,
signed-in pages on production and runtime logs.

Not audited yet: signed-in pages on production. On pull requests, the `Accessibility` workflow is
meant to audit `/` of the Vercel Preview and keep the report as an artifact.

## Gate verification

Pending. On the first pull request after Vercel is connected, confirm that the audit runs, that it
fails on a score below 90 and that the pull request is not green before it ends. Record it here.

2026-12-26: still pending. The workflow has never run (0 runs over 17 pull requests). The likely
cause, not confirmed, is that Vercel creates no GitHub deployments for this repository.

2026-12-26, second ship (`1bf5a1c`): still pending. The workflow has still never run.

2026-12-27, third ship (`2cf34e3`): still pending. The workflow has still never run.

## Manual keyboard and screen-reader checks

No screen-reader check yet.

## Visual theme, by-hand checks (2026-12-24)

Built app (`next start`) in headless Chromium, `docs/features/visual-theme.md`. Signed-in and
unavailable views used made-up credentials, a local database and a stand-in for Google.

| Check | Result |
| --- | --- |
| Three views at 360 and 1280 px: moon and hill shown, no horizontal scroll | Pass |
| Nothing overlaps the moon, also with a message and a 60-character name | Pass |
| Short (360x200, 640x320) and tall (1280x1600) windows | Pass |
| 180 px wide, a stand-in for 200% zoom at 360 px: nothing cut off | Pass |
| "Olá, João Conceição!" drawn entirely in Grandstander | Pass |
| Cyrillic and emoji in a name use the system font | Pass |
| Heading fonts blocked or still loading: headings show in the system font | Pass |
| Square, wide, tall and transparent photos drawn as 64 px circles | Pass |
| Missing or failed photo: no circle, border or gap remains | Pass |
| Keyboard focus ring on each button: 3 px `moon`, 3 px gap | Pass |
| Signed out, no request to a Google host | Pass |
| Forced colors: button, text and focus ring stay visible | Pass |
| axe (WCAG 2 A and AA) on the three views | No violations |

axe could not judge color contrast over the scene, so contrast rests on `styles/tokens.test.ts`.
Not checked: Safari, Firefox, a real phone, and text-only enlargement.

## Welcome illustration, by-hand checks (2026-12-24)

Built app (`next start`) in headless Chromium, `docs/features/welcome-illustration.md`. Signed-in and
unavailable views used made-up credentials, a local database (stopped address for unavailable) and a
stand-in for Google.

| Check | Result |
| --- | --- |
| Three views: one illustration, last in `main`, one ghost and three blank tombstones | Pass |
| 360 and 1280 px: ghost and tombstones on the hill, none cut off | Pass |
| Also 320, 390, 768 and 1920 px: every foot at or below the hill's edge | Pass |
| No overlap with text, photo, button or moon; no horizontal scroll | Pass |
| With a message, a 60-character name and a photo | Pass |
| Test sign-in section (`next dev`), 360 and 1280 px: the drawing comes after it, on the hill, no overlap, no horizontal scroll | Pass |
| Short (360x200, 640x320) and tall (1280x1600) windows | Pass |
| 180 px wide: the drawing shrinks in proportion, still on the hill | Pass |
| Keyboard: the illustration takes no focus | Pass |
| Forced colors: text, button and focus ring visible; the hill vanishes, the drawing stays | Pass |
| Built `/`: one `<link rel="icon">`, answering 200 `image/svg+xml` | Pass |
| Tab icon at 16 and 32 px on mock light and dark tab bars | Pass, see below |
| axe (WCAG 2 A and AA) on the three views | No violations |

For the developer to judge: whether the drawing is charming and friendly, and whether the icon reads
as a ghost at 16 px (checked only on rendered mock-ups, not in a real browser's tab bar).
Not checked: Safari, Firefox, a real phone, and text-only enlargement.

## Icon set, by-hand checks (2026-12-24)

Built app (`next start`) in headless Chromium, `docs/features/icon-set.md`. Signed-in and unavailable
views used made-up credentials, a local database (stopped address for unavailable) and a stand-in for
Google.

| Check | Result |
| --- | --- |
| 360 and 1280 px: icon and "Sair" on one line, centered, 8 px apart, pill 48 px, no h-scroll | Pass |
| Icon 20 x 20 px, drawn in the button's text color | Pass |
| 180 px wide: one line, nothing cut off | Pass |
| Text at twice the size (by style override): button grows, icon stays 20 px, centered | Pass |
| Forced colors: icon takes the color of the button's text | Pass |
| JavaScript off: the icon is in the page the server sends | Pass |
| Keyboard: the button is the only stop; the icon takes no focus | Pass |
| Accessible name exactly "Sair"; a click on the icon or on the text signs out | Pass |
| Signed out: no icon from the set | Pass |
| axe (WCAG 2 A and AA) on the signed-out, signed-in and unavailable views | No violations |
| Test sign-in buttons (`next dev`): same boxes as before; a 3-line label stays centered | Pass |

Compressed JavaScript loaded by `/` (gzip of each script, summed): 139,906 bytes before the feature,
141,038 after, a growth of 1,132 bytes (limit 5 kB).

Not checked: Safari, Firefox, a real phone, a screen reader and the browser's own text-only zoom.

## Friend avatar, by-hand checks (2026-12-24)

Built app (`next start`) in headless Chromium, `docs/features/friend-avatar.md`. Signed in with
made-up friends, a local database, a stand-in for Google and a made-up photo.

| Check | Result |
| --- | --- |
| 360 and 1280 px: photo, `AS`, `MW`, `É`, `DL` and ghost are 64 px circles in one place | Pass |
| The four fills differ; `MW` fits inside the circle | Pass |
| A photo failing before or after scripts load: initials, greeting does not move | Pass |
| A name of about 60 characters wraps beside the circle; no overlap or horizontal scroll | Pass |
| 180 px wide: circle keeps its size, the greeting wraps | Pass |
| Text at twice the size (by style override): `MW` is clipped by the circle, greeting whole | Pass |
| JavaScript off: a missing photo shows the initials | Pass |
| JavaScript off: a failed photo shows the broken-image mark inside the circle | As expected |
| Forced colors, dark and light: border and initials visible, fill gone | Pass |
| Forced colors, light: the ghost's body nearly vanishes; eyes and mouth stay | See note |
| Keyboard: the first Tab stop is the button | Pass |
| Accessibility tree of `main`: only the heading and the button | Pass |
| Substitute views request nothing outside the app; no email in the page's HTML | Pass |
| axe (WCAG 2 A and AA) with a photo, initials and the ghost | No violations |

Note: the Brief allows the ghost to look different in high-contrast mode. For the developer to judge:
whether the three forms are charming.
Not checked: Safari, Firefox, a real phone, a screen reader and the browser's own text-only zoom.

## Draft order, by-hand checks (2026-12-24)

`next dev` with the test sign-in in headless Chromium, `docs/features/draft-order.md`, with made-up
friends and a local database. Not repeated on the built app.

| Check | Result |
| --- | --- |
| 360 and 1280 px: someone missing, year choice, confirmation, failure message, order | Pass |
| A 60-character name and an empty name in the order: no overlap or horizontal scroll | Pass |
| Keyboard: year, start button and "Sair" in that order; arrows change the year | Pass |
| Confirmation opens with focus on "Voltar"; "Voltar" and Escape return it to the start button | Pass |
| After a start, focus moves to the order's heading, or back to the start button if one remains | Pass |
| JavaScript off: the names and the order are in the page | Pass |
| No email or record id in the HTML, the page's data or the answer to a start | Pass |
| axe in Chromium at 320 px on the five views; nothing scrolls sideways | No violations |
| Answer delayed, confirmation closed by a third Escape: focus on the start button, unavailable | Pass |
| Then Enter on it sends nothing; when the order arrives, focus moves to its heading | Pass |
| No answer: "Voltar" does nothing at about 9.3 s and works at about 10.5 s | Pass |
| Answer after "Voltar" was released: focus moves to the order's heading | Pass |
| Connection lost after that: failure message, and the start button works again | Pass |

Note: axe could not decide the contrast of some text; the stylesheet tests cover those pairs.
Not checked: the built app, Safari, Firefox, a real phone, a screen reader,
forced colors, 180 px wide and text-only enlargement.

## Draft undo, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/draft-undo.md`, with made-up
friends and a local database, at 360 and 1280 px, with a 60-character name in the order. Not
repeated on the built app.

| Check | Result |
| --- | --- |
| Order, confirmation, both messages, after an undo, other year's order: nothing overlaps or scrolls sideways | Pass |
| axe (WCAG 2 A and AA) on those views | No violations |
| Keyboard: Tab reaches the undo button; Enter opens the confirmation with focus on "Voltar" | Pass |
| Escape and "Voltar" delete nothing and return focus to the undo button | Pass |
| After an undo, also when the other year's order takes its place: focus on "Sorteio da ordem" | Pass |
| `replaced`, a refusing database and a lost connection: message shown, focus on the undo button | Pass |
| Answer delayed: the confirmation holds for 10 seconds, then "Voltar" works | Pass |
| Then the undo button is focused, unavailable and sends nothing more; the answer moves focus on | Pass |

Not checked: the built app, Safari, Firefox, a real phone, a screen reader, forced colors, 180 px
wide, text-only enlargement and JavaScript off.

## Draft board, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/draft-board.md`, with made-up
friends and a local database, at 360 and 1280 px, with 60-character names and an empty name. Not
repeated on the built app.

| Check | Result |
| --- | --- |
| Board, `/` with the link, both forms of "no draft": nothing overlaps or scrolls sideways | Pass |
| axe (WCAG 2 A and AA) on those views | No violations |
| Accessibility tree: one level 1 heading; five lists, each named by its level 2 heading | Pass |
| Keyboard: Tab reaches each link, with the focus ring; Enter follows it | Pass |
| After an undo, following the link shows "no draft"; after a new draft, the new order | Pass |
| The browser's back button can show the board as it was, as the Brief allows | As expected |
| JavaScript off: the 20 turns and both links work | Pass |

Not checked: the built app, Safari, Firefox, a real phone, a screen reader, forced colors, 180 px
wide and text-only enlargement.

## Draft picks, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/draft-picks.md`, with made-up
friends and a local database, at 360 and 1280 px, with an 80-character name without spaces. Not
repeated on the built app.

| Check | Result |
| --- | --- |
| On turn, not on turn, confirmation, messages, 20 picks, `/` with picks: nothing overlaps or scrolls sideways | Pass |
| axe (WCAG 2 A and AA): on turn, not on turn, invalid and duplicate name, confirmation, after a pick, no draft | No violations |
| Keyboard: Tab reaches the field, its button and the link back, in that order | Pass |
| Enter in the field opens the confirmation with focus on "Voltar"; Escape and "Voltar" keep the text and focus the button | Pass |
| Confirming by keyboard: focus on the turn line, with its ring; a duplicate name: focus on the field | Pass |
| `failed` (refusing database, offline): message, text kept, focus on the button | Pass |
| `turn_over` and a newer draft: message shown, focus on the turn line | Pass |
| Draft undone by keyboard confirmation: focus on the heading of "no draft", with its ring | Pass |
| Undo refused by a pick: message below the link to the draft, focus on the order's heading, no button | Pass |
| Answer delayed: the confirmation holds for 10 seconds, sends nothing more, and focus follows the answer | Pass |
| JavaScript off: the field shows; Enter and its button send nothing | Pass |

axe could not decide the contrast of some text; the stylesheets use only measured pairs.
Not checked: the built app, Safari, Firefox, a real phone, a screen reader, forced colors, 180 px
wide and text-only enlargement.

## Pick correction, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/pick-correction.md`, with
made-up friends and a local database, at 360 and 1280 px, with 80-character names without spaces.
Not repeated on the built app.

| Check | Result |
| --- | --- |
| "Corrigir" below each picked name, which keeps the width of the others: no overlap or sideways scroll | Pass |
| Board, dialog, each dialog message, the late message and `undone`: nothing scrolls sideways | Pass |
| axe (WCAG 2 A and AA) on those views | No violations |
| Keyboard: Tab reaches the link back, then each "Corrigir" in turn order | Pass |
| Enter opens the dialog with the saved name in the focused field, with its ring | Pass |
| Escape and "Voltar" send nothing and focus "Corrigir"; opened again, the field has the saved name | Pass |
| Enter saves: the board shows the new name, and its "Corrigir" has the focus | Pass |
| Empty, "...", 81 characters: message, nothing sent; the saved name again closes, nothing sent | Pass |
| `name_taken` and `changed`: message, field focused; `changed` shows the stored name | Pass |
| `failed` (refusing database, lost connection): message, "Salvar correção" focused | Pass |
| `undone`: with a newer draft, message and focus on the turn line; without one, on the heading | Pass |
| Answer delayed: sent once, the dialog holds for 10 seconds, then "Corrigir" does nothing | Pass |
| Late answers: message in the turn until "Corrigir" is pressed; focus moves only if lost | Pass |
| A correction leaves the text of the pick field as it was | Pass |
| JavaScript off: the button shows and does nothing | Pass |

Not checked: the built app, Safari, Firefox, a real phone, a screen reader, forced colors, 180 px
wide and text-only enlargement.

## Live draft room, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/live-draft-room.md`, with
made-up friends and a local database, one browser context per friend or device, at 360 and 1280 px.
Not repeated on the built app.

| Check | Result |
| --- | --- |
| Four browsers, a whole draft of 20 picks: each pick on every screen (slowest 2.3 s) | Pass |
| A draw, an undo and a new draw show on an open page; focus, if lost, goes to the turn line or heading | Pass |
| After pick 20, no further request | Pass |
| Typed text, caret and focus in the pick field, kept when another friend's correction arrives | Pass |
| Correction dialog: an untouched field follows; other text stays with `changed`, focus unmoved | Pass |
| A pick made under an open dialog: nothing in the status element, one sentence on closing | Pass |
| Confirmation stays over a turn taken elsewhere; its message goes at the next turn | Pass |
| A draft replaced under an open correction dialog: closed, message, focus on the turn line | Pass |
| A pick saved whose answer is lost: no message, once the page shows it | Pass |
| Offline: notice after about 6 s; online: it goes, "Conexão recuperada." in the status element | Pass |
| Hidden tab (simulated): no request in 8 s; visible again: one at once | Pass |
| Pause (fake clock): no request; Tab and Enter resume, with a focus ring; focus to the turn line | Pass |
| A scrolled page keeps its position when a pick arrives | Pass |
| A lost session (cookies cleared): the browser goes to `/` | Pass |
| Board, both notices and the dialog with `changed`: nothing scrolls sideways | Pass |

Not checked: a screen reader (only the text of the status element was read), so that a pick is
spoken is still to be heard; axe on these views; the built app; Safari, Firefox, a real phone, a
real background tab or sleeping computer, a real network drop, forced colors, 180 px wide,
text-only enlargement, JavaScript off and the browser's back button onto an old board.

## Live home, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/live-home.md`, with made-up
friends and a local database, one browser context per friend, at 360 and 1280 px. Not repeated on
the built app.

| Check | Result |
| --- | --- |
| Two or more browsers: the last sign-in, a draw, an undo, a new draw and the first pick show on an open `/` (slowest 1.8 s) | Pass |
| Each of those changes is in the status element; one's own draw and undo are not | Pass |
| An open start or undo confirmation stays through an update; "Voltar" then goes to the order's heading, with one announcement | Pass |
| The `replaced` and `picked` messages show with their page, and go at the next change | Pass |
| A start saved whose answer is lost: no message | Pass |
| A focused undo button replaced by another draft's: focus goes to the order's heading | Pass |
| Order with a pick and no start: no request; one on a (simulated) return to the tab | Pass |
| Offline: notice; online: it goes, "Conexão recuperada." in the status element | Pass |
| Pause (fake clock): Tab reaches the resume button, with a focus ring; Enter goes to the heading | Pass |
| A scrolled page keeps its position when an update removes the order | Pass |
| A lost session (cookies cleared): the sign-in page, which makes no request | Pass |
| Someone missing, a start, an order and both notices: nothing scrolls sideways | Pass |
| Another friend draws the year asked about, renaming the start button: "Voltar" and Escape go to that order's heading; with nothing changed, back to the button | Pass |

Not checked: a screen reader (only the text of the status element was read), axe on the notices in
a browser, the built app, Safari, Firefox, a real phone, a real background tab, forced colors,
180 px wide, text-only enlargement and JavaScript off.

## Captain choice, by-hand checks (2026-12-25)

`next dev` with the test sign-in in headless Chromium, `docs/features/captain-choice.md`, with
made-up friends and a local database, at 360 and 1280 px, with 80-character names without spaces.
Drafts were written straight to the database. Not repeated on the built app.

| Check | Result |
| --- | --- |
| Draft page with the link, choosing, confirmation, chosen, not a player, not over: no sideways scroll | Pass |
| `already_chosen`, `failed` and `undone` messages: no sideways scroll | Pass |
| axe (WCAG 2 A and AA) on those views, the confirmation and those three messages | No violations |
| Pick 20 arriving on an open draft page shows the link, with no reload; Enter follows it | Pass |
| Keyboard: Tab reaches each "Escolher" in turn order, then the two links, with the focus ring | Pass |
| Enter opens the confirmation on "Voltar"; Escape and "Voltar" save nothing and focus "Escolher" | Pass |
| Confirming by keyboard: focus on the captain's line, with its ring | Pass |
| Another friend's captain: only "Já escolheu" before one's own choice, the name after it | Pass |
| From a stale page, another name: `already_chosen`, focus on the captain's line | Pass |
| A choice held behind another of the same friend: same name, no message; another, the message | Pass |
| `failed` (offline): message, focus on "Escolher"; pressing it again removes the message | Pass |
| `undone`: with a newer draft, message; without one, none; focus on the heading both times | Pass |
| Answer delayed: sent once, the dialog holds for 10 seconds, then "Escolher" does nothing | Pass |
| JavaScript off: the names show; "Escolher" sends nothing | Pass |

Not checked: the built app, Safari, Firefox, a real phone, a screen reader, forced colors, 180 px
wide, text-only enlargement and the browser's back button onto an old page.

## Season lists, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/season-lists.md`, with
made-up friends and a local database, with two 80-character names without spaces. The draft was
written straight to the database. Not repeated on the built app.

| Check | Result |
| --- | --- |
| The page before and after one's own choice: one column at 360 px, two at 640, four at 1280 | Pass |
| Those views and `/` with both links, at 360, 640 and 1280 px: no overlap, no sideways scroll | Pass |
| An 80-character friend's name, at 360 and 1280 px: no sideways scroll | Pass |
| A long captain's name: it breaks inside its list, with the mark below it | Pass |
| "Seu capitão" stays 480 px wide on the wide page; "no draft" keeps the 480 px column | Pass |
| axe (WCAG 2 A and AA) on the page before and after the choice, "no draft" and `/`, 360 and 1280 px | No violations |
| Keyboard: the two links on `/` and the draft page's link show the focus ring; Enter follows | Pass |
| Confirming a choice: focus on the captain's line, and the lists show the marks with no reload | Pass |
| JavaScript off: the four lists show | Pass |

Not checked: someone who is not a player in a browser (automated tests only), the built app,
Safari, Firefox, a real phone, a screen reader, forced colors, 180 px wide and enlarged text.

## Name register, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/name-register.md`, with
made-up names and a local database, at 360 and 1280 px, on Node 24. Not repeated on the built app.

| Check | Result |
| --- | --- |
| Empty page, a dozen names, 1,000 names with one of 80 characters without spaces: no sideways scroll | Pass |
| With 1,000 names: no heading, text, field, button, link or name overlaps another | Pass |
| axe (WCAG 2 A and AA) on `/`, the empty page, 1,000 names, the result and two messages (nothing typed, failed) | No violations |
| Keyboard: Tab reaches the link on `/`, then on `/names` the field, the button and the link back | Pass |
| Visible focus ring on the field, the button and both links | Pass |
| Enter in the field adds a line and sends nothing | Pass |
| Nothing typed and 1,001 lines: message, focus on the field, nothing sent | Pass |
| The worked example: its message and list, only "..." left, focus on the field | Pass |
| Offline: `failed` message, text kept, focus on the button | Pass |
| Answer held: field read-only, more presses send nothing, focus stays on the button | Pass |
| 25 repeated names: 20 shown and "e mais 5." | Pass |
| A lost session (cookies cleared): the button leads to `/`, nothing is stored | Pass |
| JavaScript off: the 1,000 names show; the button sends nothing | Pass |

Not checked: a screen reader, so that the result is spoken is still to be heard; axe on the
over-the-limit message; the built app, Safari, Firefox, a real phone, forced colors, 180 px wide and
enlarged text.

## Death record, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/death-record.md`, with
made-up friends and a local database, at 360 and 1280 px, with 80-character names without spaces.
The draft of 2026 was written straight to the database. Not repeated on the built app.

| Check | Result |
| --- | --- |
| Lists with marks, both dialogs, the form's messages and `failed`: no overlap or sideways scroll | Pass |
| `already_recorded`, `changed`, `undone`, 20 deaths and before 1 January: no sideways scroll | Pass |
| axe (WCAG 2 A and AA) on those views, dialogs and messages | No violations |
| Keyboard: Tab reaches "Registrar morte", with the focus ring; Enter opens on the name field | Pass |
| Escape on each dialog saves and erases nothing, and returns focus to its button, with the ring | Pass |
| The focus ring on the name and date fields; the date field's calendar icon on the dark surface | Pass |
| Each form problem: message in the dialog, focus on its field | Pass |
| Offline, to record and to undo: message and focus as in the Brief | Pass |
| Answer delayed: sent once, the dialog holds for 10 seconds, then the buttons do nothing | Pass |
| JavaScript off: the marks show | Pass |

Not checked: the built app, Safari, Firefox, a real phone (their date and list pickers), a screen
reader, forced colors, 180 px wide, enlarged text and a date typed only in part.

## Pick from a list, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/pick-from-list.md`, with
two or more made-up friends, made-up names and a local database, on Node 24, at 360x740,
360x360 and 1280x800. Not repeated on the built app.

| Check | Result |
| --- | --- |
| 1,000 names, one of 80 characters without spaces: the list and its count at 360 px, no sideways scroll | Pass |
| The 80-character name in the list (360 and 1280 px), the confirmation and the register button (360 px): it wraps | Pass |
| Typing with 1,000 names, processor slowed 4 times: 22 to 44 ms from a key to the next frame | Pass |
| The same, deleting back to all 1,000 names: up to 326 ms | Noted |
| Search by words, in any order, case, accents and spaces; none found; 81 characters | Pass |
| 360x360, as under a phone's keyboard: the list scrolls to the last name | Pass |
| 360x360, no name found, with the register button above: the dialog itself scrolls | Noted |
| Names found: the button and its hint follow the last one, secondary look; none found: above, main look (360, 360x360, 1280) | Pass |
| The button after the names, by keyboard: Tab reaches it, ring whole, focus kept while sending and after a failure, message by it | Pass |
| axe (WCAG 2 A and AA) with the button after the names, the same with the failure, and above | No violations |
| A registration held, list closed and reopened (360): unavailable, read-only, no second send; free at 10 s; the late answer opens nothing | Pass |
| 360x360: a focused 80-character name is taller than the list, so its end is out of view | Noted |
| By keyboard alone: open, search, Tab to a name, confirmation, "Voltar" and Escape, focus on the button | Pass |
| Enter in the search chooses nothing; the kept text is selected on reopening; Escape twice closes | Pass |
| Focus ring on the field, the names (drawn inside) and the buttons | Pass |
| A picked name: "Já escolhido", it takes focus, pressing it does nothing | Pass |
| Register and choose, also one another friend registered meanwhile, with their spelling | Pass |
| Names not loaded (no network; no answer at 10 seconds): message, then "Tentar de novo" | Pass |
| Registering fails: message, focus on the button; on its way: field read-only; after closing, nothing opens | Pass |
| A name deleted from the database: `not_registered`, focus on "Escolher um nome" | Pass |
| A correction takes the focused name: the mark appears and the focus stays | Pass |
| The turn picked on another device, another friend's sign-in, an undo, a newer draft: list closes, message and focus of the Brief | Pass |
| A lost session, on opening, with the list open and on registering: `/` | Pass |
| axe (WCAG 2 A and AA): waiting, failed, names, none found with the button, too long, registering failed, the page with `not_registered` | No violations |
| JavaScript off: the board shows; the button does nothing | Pass |

Not checked: a screen reader, so that the count is spoken is still to be heard; a real phone, so
neither its keyboard over the dialog nor the lag there; axe on the dialog with nothing registered;
the disconnected and paused notices with the list open; the built app, Safari, Firefox, forced
colors, 180 px wide and enlarged text.

## Scoreboard, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/scoreboard.md`, with made-up
friends and a local database, at 360 and 1280 px, on Node 24. Server and browser were set to 28 July
2027; 2025 stood for a year that is over. The drafts were written straight to the database. Not
repeated on the built app.

| Check | Result |
| --- | --- |
| Before and after one's choice, a tie, no death, the year over: no overlap or sideways scroll | Pass |
| Four 80-character friends' names without spaces, in the sentences too: the same | Pass |
| axe (WCAG 2 A and AA) on those views | No violations |
| Accessibility tree: level 2 heading, then an ordered list reading name, place and points | Pass |
| Record, undo and choice: new scoreboard with no reload; message and focus as before | Pass |
| Another friend sees a recorded death on reload | Pass |
| JavaScript off: the scoreboard can be read | Pass |

Not checked: a screen reader, Safari (which may not announce a list without markers as a list),
Firefox, a real phone, forced colors, 180 px wide and enlarged text.

## Correction from the list, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/correction-from-list.md`,
with two made-up friends acting, made-up names and a new local database, on Node 24, at 360x780,
360x360 and 1280x800. The other friends' picks and the changes under an open dialog were written
to the database. Not repeated on the built app.

| Check | Result |
| --- | --- |
| "Pelle" to "Pelé": search focused and selected, the marks do nothing, Enter chooses nothing, nothing sent before "Salvar correção" | Pass |
| "Voltar" and Escape in either step: nothing sent, focus on "Corrigir", the saved name in the search again | Pass |
| "Usar a grafia" for an accent and an apostrophe: the pick changes, the registered row does not | Pass |
| Register then confirm, a saved name that is not registered, and each outcome of `repeated` | Pass |
| `not_registered`, `name_taken`, `changed`, `failed`: message and focus of the Brief | Pass |
| The saved name changing in the list, in the confirmation and with the call on its way; a pick taking the focused name | Pass |
| Undo, with and without a newer draft, and the pick deleted by hand, in either step | Pass |
| On its way: sent once, held for 10 seconds; a registration held: the list opened again is read-only, a name does nothing | Pass |
| Another friend signs in on this browser: the dialog stays and gets `failed` | Pass |
| By keyboard alone: "Corrigir", search, Tab to a name, "Voltar", "Salvar correção"; ring on each | Pass |
| 80-character names without spaces in the list and the confirmation: no sideways scroll | Pass |
| 360x360, as under a phone's keyboard: a name can be reached and pressed | Pass |
| 360x360, as the list opens: the saved name and reminder fill the dialog, so names show only after scrolling it | Noted |
| axe (WCAG 2 A and AA): the list just opened, with both marks, "Usar a grafia", register offered, too long, an unregistered saved name; the confirmation plain and with each message | No violations |
| Picking from the list: empty search, no description, its own mark, the pick saved | Pass |
| The saved name changes and the focused name or "Usar a grafia" goes: focus on the search, ring shown, no scroll (360x780, 360x360, 1280) | Pass, after the fix of 2026-12-26 |
| The same in the pick list, when a correction takes the typed name and the focused button to register goes | Pass, after the same fix |
| Focus stays where the focused control does: "Voltar", a name whose mark goes, and a click away from a name | Pass |

Not checked: a screen reader; a real phone and its keyboard; the built app, Safari, Firefox, forced
colors, 180 px wide and enlarged text; JavaScript off; the disconnected and paused notices and a
lost session with the correction open; 1,000 names in a correction.

## Name removal, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/name-removal.md`, with made-up
friends (two acting on `/names`) and names, a new local database, on Node 24, at 360x780, 360x360
and 1280x800. Not repeated on the built app.

| Check | Result |
| --- | --- |
| Search, count, "Remover" only while searching; only spaces count as no search | Pass |
| "Voltar" and Escape: nothing removed, focus back on that "Remover" | Pass |
| Removed: search text kept, message, focus on the search; several in a row; removed by the other first | Pass |
| `failed`, the call never arriving and the table gone: message below the name, focus on its "Remover" | Pass |
| Held answer: the dialog holds 10 seconds, then closes; "Remover" and "Cadastrar" send nothing; the search still filters | Pass |
| Late answer: focus to the search when it was lost, also with another tab in front; kept when it was not | Pass |
| Late `failed` with its name filtered out: message below the search | Pass |
| A registration on its way: "Remover" does nothing and looks so | Pass |
| The last name: the empty sentence, the message, focus on the heading | Pass |
| A pick of the removed name keeps it, in the record and on the board | Pass |
| 1,000 names and an 80-character name without spaces: no overlap or sideways scroll; focus in view | Pass |
| By keyboard alone: search, Tab to "Remover", "Voltar", "Sim, remover"; ring shown | Pass |
| The search field's clear button on the dark theme: seen, and it empties the search | Pass |
| `<b>x</b>` shown as text in the dialog and the accessible name | Pass |
| axe (WCAG 2 A and AA): plain list, names found, none found, confirmation, removed, `failed`, no name left | No violations |
| 1,000 names, from a key press to the next frame, in development: up to about 180 ms when most names match, about 15 to 60 ms when few do | Noted |

The focus rule for a registration came after this table. Warden checked it the same day in Chromium,
on a scratch page with the real components and stubbed actions, not in the app:

| Check | Result |
| --- | --- |
| A registration's page drops the focused "Remover": focus on the search, or on the heading with no name left | Pass |
| The same after clicking away, or with the focus elsewhere: not moved | Pass |

Not checked: a screen reader, so that the count, the name of each "Remover" and the result are still
to be heard; a real phone and its keyboard, so "no noticeable wait" with 1,000 names is open; the
built app, Safari, Firefox, forced colors, 180 px wide and enlarged text.

## Unlisted death, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/unlisted-death.md`, with made-up
friends and names and a new local database, on Node 24, at 360x780 and 1280x800, server and browser
on 26 December 2026. The draft, and the changes made under an open page, were written to the
database. A request was held, or cut off, by the test browser. Not repeated on the built app.

| Check | Result |
| --- | --- |
| Section empty, with three records and an 80-character name without spaces, the dialog and the confirmation: nothing overlaps or scrolls sideways | Pass, see below |
| By keyboard: "Registrar outra pessoa", the dialog, Escape, "Voltar", "Desfazer" and its confirmation; a ring on each | Pass |
| The form's own messages: focus on the field concerned, nothing sent | Pass |
| `on_list`, `already_recorded`, `changed`, `failed` to record and to undo, a newer draft: message and focus | Pass |
| A record, a listed death or a captain's choice on its way: the other buttons do nothing; after 10 seconds the dialog closes | Pass |
| `<b>x</b>` as a name is text; JavaScript off: the names are in the page | Pass |
| axe (WCAG 2 A and AA): section empty and filled, both dialogs, every message but that of a newer draft | No violations |

The first capture showed, at 1280 px, the mark and "Desfazer" spread apart in a card shorter than
its neighbours; fixed before the images were taken again.

Not checked: a screen reader, a real phone and its keyboard, the built app, Safari, Firefox, forced
colors, 180 px wide and enlarged text; the date field typed by hand (the check set its value).

## Current round first, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/current-round-first.md`, with
made-up friends and names and a new local database, on Node 24, at 360 and 1280 px wide. The draft
and the fourth pick were written to the database under the open page. Not repeated on the built app.

| Check | Result |
| --- | --- |
| 0, 4, 5, 19 and 20 picks, with 60-character friends' names and 80-character picks without spaces: no overlap, nothing past the edges, no horizontal scroll | Pass |
| The current round is told by its 1 px `moon` border and its label; no border with 20 picks | Pass |
| Tab goes down the page in the order seen, with 5 and 20 picks | Pass |
| 3 to 4 picks, focus on "Corrigir" of turn 1: same button, now in the last round; no scroll call | Pass |
| The same with the page at the top or part way: scroll position unchanged | Pass |
| The same with the page at the bottom: it shifts by the height of the round that left, as it does with nothing focused (the browser's scroll anchoring) | Accepted by the Brief |
| 3 to 4 picks with the correction open, searching or confirming: dialog and focus stay; "Voltar" and saving return to "Corrigir" of turn 1 | Pass |
| Forced colors, dark and light: the border shows, thinner than the focus ring | Pass |

Full-page captures with forced colors mixed both palettes, so the check used a tall window.

Not checked: a screen reader, so that the current round's heading is still to be heard as the
current one; a real phone, Safari, Firefox, the built app, 180 px wide and enlarged text.

## Pick announcement, by-hand checks (2026-12-26)

`next dev` with the test sign-in in headless Chromium, `docs/features/pick-announcement.md`, with
made-up friends and names and a new local database, on Node 24, at 360x780, 360x360 and 1280x800.
The draft, and the picks by others, were written to the database under the open page. A hidden tab
was stood in for by overriding `visibilityState`, the 30 minutes by the test browser's clock, a
disconnection by taking it offline, and a call on its way by holding the request. Not repeated on
the built app.

| Check | Result |
| --- | --- |
| Picks made while the tab was hidden, after the pause and while offline: announced on return; no request while hidden | Pass |
| Offline: the notice stays in `status` behind the dialog; on closing, "Conexão recuperada." | Pass |
| A correction closed by saving: one announcement with the picks that waited, then focus on that "Corrigir" | Pass |
| A pick or correction held more than 10 seconds: left by "Voltar", the announcement opens; the late answer leaves it open, with the focus | Pass |
| Deleted until no line is left: it closes; the turn saved again is announced | Pass |
| Back or forward button with the dialog open: the dialog goes with the page; the focus is moved nowhere | Pass, see below |
| Back or forward to an old draft page: nothing at once, then the first update announces what was missing | Pass |
| 1 and 15 lines, 60-character friends' names and 80-character picks without spaces: nothing scrolls sideways; "Continuar" seen and reached | Pass |
| A press outside closes nothing, but the focus leaves "Continuar" for the dialog itself (the browser's own) | Noted |
| Tab does not reach the page behind | Pass |
| axe (WCAG 2 A and AA), with 1 and with 15 lines | No violations |

With the dialog open, back and forward leave the focus on nothing, as they do without it. Checked
again after the review's fix, with Next's own navigation (no full page load), together with
"Continuar", Escape, one's own turn and a draft undone or replaced under the dialog.

Not checked: a screen reader, so that a pick said once is still to be heard; a real phone, Safari,
Firefox, the built app, forced colors, 180 px wide and enlarged text.

## Pick announcement look, by-hand checks (2026-12-27)

`next dev` with the test sign-in in headless Chromium, `docs/features/pick-announcement-look.md`,
with made-up friends and names, a drawn cartoon as the only photo and a new local database, on Node
24, at 360x780, 360x360 and 1280x800. The picks were written to the database under the open page.
Not repeated on the built app.

| Check | Result |
| --- | --- |
| One pick with a photo and without; with no friend's name, the ghost: a 32 px circle, initials 12 px | Pass |
| The picked name on its own line, 24 px bold in the moon's color; the turn below, muted | Pass |
| From one line to two and back: the highlight moves, the dialog and the focus on "Continuar" stay | Pass |
| A photo that fails shows the initials; a new address shows under the open dialog, nothing read out | Pass |
| Name and description of the dialog in the browser's accessibility tree: the texts, no initials | Pass |
| 60-character friends' names and 80-character picks without spaces: they wrap, nothing scrolls sideways | Pass |
| The photo stays 32x32 beside them; the board's pictures stay 64 px | Pass |
| 15 lines: the dialog scrolls inside, opens at its top, "Continuar" in sight | Pass |
| Forced colors, as Chromium emulates them: the name stands out by size and weight | Pass |
| axe (WCAG 2 A and AA), with 1 and with 15 lines | No violations |

Not checked: a screen reader, a real phone, Safari, Firefox, a real high-contrast mode, the built
app, 180 px wide and enlarged text.

## Extra round, by-hand checks (2026-12-31)

`next dev` with four made-up friends and a disposable local database, in Chromium, at 360 px and
1280 px: a draft of 2027 with 16 rounds, 63 names of 80 characters (half of them one unbroken word)
and two deaths.

- Neither the draft's page nor `/seasons/2027` scrolls sideways, and no paragraph, heading, list
  line or button is wider than its box. The dialog that records a death does not either.
- Screenshots of the first 2,200 px of both pages showed no overlap. The rest was measured, not
  looked at.
- The extra round's states (under way, full, closed by the year end), the refusal of a name in
  "Fora das listas" and the death date before the pick were looked at with short names.

Not checked: a screen reader, a real phone, Safari, Firefox, the built app, 180 px wide and
enlarged text.

## Extra round opening, by-hand checks (2027-01-01)

`next dev` with the test sign-in and four made-up friends on a disposable local database, in
Chromium, at 360 px and 1280 px. The server's clock was shifted to February and March 2027.

- The year page with the offer, the open round and both at once, with 80-character friends' names
  and picks: neither it, its two dialogs nor the draft page scrolls sideways.
- Screenshots of the offer, the open round, each dialog and each message showed no overlap at 360 px
  and 1280 px. With the 80-character names, only 360 px was looked at; 1280 px was measured.
- After "Voltar" the focus is on the button used; after an opening, a cancellation and a refusal,
  on the section's heading.
- A draft page with the list open closed it and said so as the round was cancelled; an open
  confirmation stayed and got the same message once sent.

Not checked: axe in a browser, a screen reader, a real phone, Safari, Firefox, the built app, 180 px
wide and enlarged text.
