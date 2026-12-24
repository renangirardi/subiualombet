# Friend avatar

## Context
A friend's picture is part of the rich look the app is built for (`docs/quest-brief.md`, "Scope"),
and the draft and list screens will show all four friends. This feature draws a substitute when
there is no photo and makes one component that later screens reuse. It touches `components/art/`,
`components/auth/`, `lib/auth/`, `app/page.tsx` and `styles/tokens.test.ts`.

## Scope
**The substitute** is a circle with the friend's initials. It has the photo's size (64 px) and
`moon` border, so either one fits the same place. It appears when the record has no photo
address and when the photo fails to load.
- Initials are dark (`onPrimary`), bold, in the body font, on one of four fills.
- A name that gives no initials gets a small smiling ghost face instead, like the one on the browser
  tab: `text`, with eyes and mouth in `background`, on `surface`.

**Initials**, from the friend's name:
1. Split the name at spaces. In each word, take the first letter or digit, with its accent. Skip a
   word that has neither.
2. Use the first of these and, if there is more than one, the last. Show them in upper case.

| Name | Shows | Name | Shows |
| --- | --- | --- | --- |
| `Ana` | A | `🎃 Ana Souza 👻` | AS |
| `Ana Souza` | AS | `(Bia) Lima` | BL |
| `João da Silva` | JS | `Ana-Maria Souza` | AS |
| `érica` | É | empty, spaces only, `👻` or `...` | the ghost |
| `  caio   melo  ` | CM | | |

**Fill**, from the friend's place in `ALLOWED_EMAILS`, so the four friends always have four
different colors, the same on every screen and device. `listPosition` is that place, from 0 to 3, in
the list that `readAllowedEmails` returns. The ghost keeps its own fill, whatever the position.

| `listPosition` | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Fill | `primary` | `success` | `textMuted` | `moon` |
| `onPrimary` on it | 7.8 | 9.7 | 8.7 | 14.1 |

Example: with `ana@example.com,bia@example.com,caio@example.com,duda@example.com`, Caio is 2, so
`textMuted`. The color is never the only cue: initials and the name beside it say who it is.

**Where the position comes from**: one function in `lib/auth/` finds it on the server from a
friend's email. `getSignedInFriend` uses it and returns `listPosition` with the friend, and
`app/page.tsx` passes it on. It is not stored, and no email reaches a component or the browser.

**One component**, `FriendAvatar`, in `components/art/`, is the only way the app shows a friend's
picture. It takes the friend's `listPosition`, name and photo address (or null), not the `id`, and
decides between photo and substitute. The photo's code and style move there from
`components/auth/`, with their behavior unchanged: asked of its own host, no referrer,
not preloaded.

**What later features rely on** (`draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`,
`season-lists` and any later screen):
- They use this component and give it those three values for each friend, never an email.
- For all four friends, the server code of the page or API route calls the same `lib/auth/` function
  with each record's email and sends only the position. A screen that reads from the API includes
  `listPosition`, name and photo address in its own contract.
- The position is not the draft order, which is `position` in `season_players`.
- The picture is always decorative, so the friend's name is visible text beside it.
- One size exists, 64 px. A feature that needs another adds it in this component and `sizing`, and
  its Brief states the size of the initials too.
- Whose turn it is, or who is captain, is never shown by the avatar's color.

## Out of scope
- `draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`, `season-lists`: showing
  friends' pictures there, other sizes, and any mark for the turn or the captain. None is prepared.
- The color of someone no longer on the list, for the first feature that shows one (`season-lists`
  or `season-history`). `/` never does.
- `friend-records` (done): the record. Nothing new is stored, and name and photo still come from
  Google.
- `icon-set` (done): the ghost face is not an icon and does not join that list.
- `welcome-illustration` (done): the scene and the tab icon stay as they are.
- `visual-theme` (done): no color is added or changed, and the photo keeps its look.
- Avatar services such as Gravatar: no request to anyone, for privacy.
- Choosing or uploading a picture, nicknames, animation, new interface text, and a retry of a failed
  photo: a minimum-scope choice.

## Acceptance criteria
"By hand" results are recorded in `docs/accessibility.md`, on the built app.

1. **Substitute instead of nothing.** Signed in with no photo address, `/` shows one substitute
   before the greeting, in the same parent, and no `img`. When a photo fails, before or after the
   page's scripts are ready, the substitute replaces it. With a photo that has not failed, there is
   no substitute. A new photo address after a failure is tried again. This replaces `friend-records`
   criterion 8 and the last sentence of `visual-theme` criterion 5.
2. **Initials.** Each name in the first "Scope" table gives exactly the result shown. With the
   ghost, the picture has no text.
3. **One color each.** Each `listPosition` gives the fill of the second table, whatever the name or
   photo, and the four fills differ. With the example list, `getSignedInFriend` returns 0 for Ana, 1
   for Bia, 2 for Caio and 3 for Duda, also when the list has capitals or spaces around addresses.
   `styles/tokens.test.ts` has a row at 4.5:1 for `onPrimary` on `success`, `textMuted` and `moon`.
   `colors` does not change, and the component's stylesheet uses only color tokens.
4. **Decorative and private.** The substitute is hidden from assistive technology, takes no focus
   and has no title or label: a screen reader meets only the greeting. It loads no file and makes
   no request. The automated accessibility tests pass with a photo, initials and the ghost.
5. **One component.** No file outside `components/art/` renders a friend's photo or substitute
   except through `FriendAvatar`, which takes neither an email nor an `id`. The HTML of `/`, signed
   in, contains no email. `npm run lint:deps` and `npm run lint:project` pass, with their rules
   unedited.
6. **Look** (by hand), at 360 px and 1280 px: photo, initials (`AS`, `MW`, `É`) and ghost are
   circles of the same size in the same place. The greeting does not move when a photo fails. A
   60-character name wraps beside the circle, and nothing overlaps or scrolls sideways.

**Existing tests.** Assertions that nothing takes the photo's place change, those about the photo's
style follow it to its new file, and the two that compare everything `getSignedInFriend` returns
gain the position. Only these may change:

| File and lines | Asserts now | Change allowed | Stays asserted |
| --- | --- | --- | --- |
| `app/page.test.tsx:77` | Heading alone in its parent | 1 child becomes 2 | Exact count |
| `app/page.test.tsx:78-80` | `main` text: greeting, "Sair" | `A` comes first | Exact text |
| `components/auth/illustrationPlacement.test.tsx:85` | Heading alone | 1 becomes 2 | Exact count |
| `components/auth/authViews.test.tsx:255-269` | Photo's look | Move, see below | All values |
| `components/auth/authViews.test.tsx:271-274` | No photo, no photo class | Move, see below | Same |
| `components/auth/authViews.test.tsx:93` | `.photo` holds no text | Drop `.photo` | The other two |
| `styles/tokens.test.ts:7-14` | Text pairs | Gains the rows of criterion 3 | Every row, 4.5:1 |
| `lib/auth/getSignedInFriend.test.ts:49-54` | Whole result | Gains `listPosition: 0` | The rest |
| `app/friendRecords.db.test.ts:58-62` | Whole result | Gains `listPosition: 0` | The rest |

- "Move": to a test beside the component, reading its stylesheet. Left behind, lines 271-274 would
  pass without checking anything. The new stylesheet also gets the checks that lines 99-135 and
  161-170 make of the old one: measured pairs, color tokens, defined variables.
- `components/auth/FriendPhoto.test.tsx` moves with the photo's code. Its import and, if needed, its
  setup change; its four tests keep every assertion.
- Setup only, no assertion: `listPosition` in `app/page.test.tsx:35, 44, 56, 87`, and name and
  `listPosition` where `SignedInView` is rendered (`SignedInView.test.tsx:9, 22`,
  `illustrationPlacement.test.tsx:23`, `authViews.test.tsx:43`, `signOutIcon.test.tsx:20`).
- The helper at `app/page.test.tsx:73` and the titles at 86 and 93 may be renamed to match.

Every other assertion holds unedited, including:
- `app/page.test.tsx:58-71, 74, 76, 81-83, 106`: one `img`, only with a photo; heading and button
  text; nothing with the role `img`;
- `components/auth/SignedInView.test.tsx:15, 31-35`: the greeting; a new address after one fails;
- `components/auth/signOutIcon.test.tsx:181-199`: no `svg` beside the greeting. "Ana" has initials,
  which are text, so only a nameless friend gets a drawing;
- `components/auth/illustrationPlacement.test.tsx:66-84`: one `svg` directly in `main`, and last;
- `app/friendRecordsEdgeCases.db.test.ts:66-91, 126-131` and
  `app/friendRecordsUnavailable.test.ts:41-59`: no `<img` without a photo, no `@`, no `<link`, a
  bare `<h1>`, and no picture in the unavailable view;
- `app/googleSignIn.test.ts:45-46, 64-65`, `app/testSignIn.db.test.ts:78-79` and
  `app/testSignInPage.test.tsx:108`: greeting, button, and one `svg` when signed out;
- `components/art/iconEntryPoint.test.tsx` and `styles/palette.test.ts`: the icon list and the 15
  colors;
- `lib/auth/isAllowedFriend.test.ts` and `lib/config/readAllowedEmails.test.ts`: who may enter, and
  the list's order and normalization;
- every other check of what `getSignedInFriend` returns: they read one field or use `toMatchObject`,
  so a new field does not reach them.

## Edge cases
- **Photo loading or slow**: the circle with its border on `surface`, as today. Initials appear only
  after a failure, so they do not flash before every photo.
- **JavaScript off**: a missing photo shows the substitute, which the server sends. A failed one
  cannot be replaced; the greeting still names the friend.
- **A transparent photo**: `surface` shows through it, as today, never the initials.
- **No name but a photo**: the photo. **No name and no photo**: the ghost beside "Olá!".
- **An accent stored as a separate character**: stays with its letter and counts as one initial.
- **Letters of another alphabet**: used as they are, in the system font.
- **The list reordered**: each friend takes the color of their new place on the next request.
  Nothing else changes.
- **An address replaced at the same place**: the new friend gets that place's color, and the other
  three keep theirs.
- **Someone no longer on the list**: they cannot enter, so `/` never shows them. They have no
  position, and no code is prepared for that. The feature that shows them must not lend them a
  current friend's color; `surface`, as for the ghost, is a suggested neutral fill.
- **An invalid list**: nobody is signed in, as today, so no position is needed.
- **Two friends with the same initials**: their colors differ, and the name is beside the picture.
- **Text-only enlargement to 200%**: the circle stays 64 px. Initials may be clipped by it, but
  never cover the greeting, which is not cut off. Page zoom enlarges both.
- **180 px wide**: the circle keeps its size and the greeting wraps, as with a photo today.
- **High-contrast mode of the operating system**: the fill may vanish; border and initials stay
  visible. The ghost may look different.
- **Several avatars on one page**: the ghost uses no ids, so copies cannot clash.
- **Local development**: the test friends have no photo, so all four show initials (A, B, C, D with
  the names in the setup guide), each in its own color.

## Open questions / assumptions
The developer accepted this entry on 2026-12-24 when `visual-identity` was split, and chose the
cartoon cemetery direction.

Decided by the developer on 2026-12-24, at this Brief's Checkpoint: approved with one change, in
decision 3. The others were Herald's defaults, confirmed as written:
1. **Initials, with a ghost only for a nameless friend.** Set aside: a ghost for everyone, closer to
   the theme but the same for all four; initials on a ghost or tombstone, where a friend's name on a
   grave may be unwelcome in this game.
2. **First and last word.** Set aside: one letter always; the first two words, which gives "JD" for
   João da Silva. Two letters can spell something rude; accepted among friends.
3. **One color for each friend**, from their place in `ALLOWED_EMAILS`: the developer's change. They
   were told that colors change only if the order of the list changes. Set aside: color from the
   record's `id` (Herald's default), where friends may share one; color from the name.
4. **Existing colors.** `primary` is also the button color, and `success` is not used elsewhere yet.
   Set aside: four new avatar colors, which need new roles and a change to `styles/palette.test.ts`.
5. **Same size and `moon` border as the photo.** On the `moon` fill the border blends in, like a
   full moon. Set aside: a different frame that shows the photo is missing.
6. **Initials only after a failure, not while loading.** Set aside: initials under every photo,
   which covers slow loading and JavaScript off but shows through transparent photos.
7. **Owned by `components/art/`**, which the draft and list modules may already use. Set aside:
   leaving the photo in `components/auth/`, which changes fewer tests now but makes the first draft
   screen move it.
8. **Decorative.** Set aside: a label with the name, which a screen reader would say twice.

Not checked here; for Artificer to confirm:
- The ratios: 7.8, 8.7 and 14.1 are tested today for the same color values; 9.7 was calculated by
  hand in `visual-theme`. If a row falls below 4.5:1, stop and report.
- That two wide initials (`MW`) fit the circle. The text size is Artificer's choice, from the scale.
- What browsers draw for a failed photo with JavaScript off, and the look in high-contrast mode.
- Whether the look is charming: the developer should see all three forms before approving.

Also for Artificer: `components/auth/authViews.test.tsx` is at its line limit. Update
`docs/codemap.md`: `components/art/` now also holds the friend's picture.
