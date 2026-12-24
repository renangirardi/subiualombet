# Friend avatar

## Context
A friend's picture is part of the rich look the app is built for (`docs/quest-brief.md`, "Scope"),
and the draft and list screens will show all four friends. This feature draws a substitute when
there is no photo and makes one component that later screens reuse. It touches `components/art/`,
`components/auth/`, `app/page.tsx` and `styles/tokens.test.ts`.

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

**Fill**, from the record's `id`, which never changes: the value of its last hexadecimal digit,
divided by 4, leaves a remainder that picks the color.

| Remainder | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Fill | `primary` | `success` | `textMuted` | `moon` |
| `onPrimary` on it | 7.8 | 9.7 | 8.7 | 14.1 |

Example: an `id` ending in `e` (14) leaves 2, so `textMuted`. Two friends may share a color. The
initials and the name beside the picture tell them apart, never the color.

**One component**, `FriendAvatar`, in `components/art/`, is the only way the app shows a friend's
picture. It takes the friend's `id`, name and photo address (or null) and decides between photo and
substitute. The photo's code and style move there from `components/auth/`, with their behavior
unchanged: asked of its own host, no referrer, not preloaded.

**What later features rely on** (`draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`,
`season-lists` and any later screen):
- They use this component and give it those three values for each friend, never an email. A screen
  that reads them from the API includes them in its own contract.
- The picture is always decorative, so the friend's name is visible text beside it.
- One size exists, 64 px. A feature that needs another adds it in this component and `sizing`, and
  its Brief states the size of the initials too.
- Whose turn it is, or who is captain, is never shown by the avatar's color.

## Out of scope
- `draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`, `season-lists`: showing
  friends' pictures there, other sizes, and any mark for the turn or the captain. None is prepared.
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
3. **Color.** Each of the 16 possible last digits gives the fill of the second table. The same `id`
   gives the same fill whatever the name or photo. `styles/tokens.test.ts` has a row at 4.5:1 for
   `onPrimary` on `success`, `textMuted` and `moon`, and for `text` on `surface`, already there.
   `colors` does not change, and the component's stylesheet uses only color tokens.
4. **Decorative and private.** The substitute is hidden from assistive technology, takes no focus
   and has no title or label: a screen reader meets only the greeting. It loads no file and makes
   no request. The automated accessibility tests pass with a photo, initials and the ghost.
5. **One component.** No file outside `components/art/` renders a friend's photo or substitute
   except through `FriendAvatar`. `npm run lint:deps` and `npm run lint:project` pass, with their
   rules unedited.
6. **Look** (by hand), at 360 px and 1280 px: photo, initials (`AS`, `MW`, `É`) and ghost are
   circles of the same size in the same place. The greeting does not move when a photo fails. A
   60-character name wraps beside the circle, and nothing overlaps or scrolls sideways.

**Existing tests.** Assertions that nothing takes the photo's place change, and those about the
photo's style follow it to its new file. Only these may change:

| File and lines | Asserts now | Change allowed | Stays asserted |
| --- | --- | --- | --- |
| `app/page.test.tsx:77` | Heading alone in its parent | 1 child becomes 2 | Exact count |
| `app/page.test.tsx:78-80` | `main` text: greeting, "Sair" | `A` comes first | Exact text |
| `components/auth/illustrationPlacement.test.tsx:85` | Heading alone | 1 becomes 2 | Exact count |
| `components/auth/authViews.test.tsx:255-269` | Photo's look | Move, see below | All values |
| `components/auth/authViews.test.tsx:271-274` | No photo, no photo class | Move, see below | Same |
| `components/auth/authViews.test.tsx:93` | `.photo` holds no text | Drop `.photo` | The other two |
| `styles/tokens.test.ts:7-14` | Text pairs | Gains the rows of criterion 3 | Every row, 4.5:1 |

- "Move": to a test beside the component, reading its stylesheet. Left behind, lines 271-274 would
  pass without checking anything. The new stylesheet also gets the checks that lines 99-135 and
  161-170 make of the old one: measured pairs, color tokens, defined variables.
- `components/auth/FriendPhoto.test.tsx` moves with the photo's code. Its import and, if needed, its
  setup change; its four tests keep every assertion.
- Setup only, no assertion: the friend's `id` in `app/page.test.tsx:35, 44, 56, 87`, and name and
  `id` where `SignedInView` is rendered (`SignedInView.test.tsx:9, 22`,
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
  colors.

## Edge cases
- **Photo loading or slow**: the circle with its border on `surface`, as today. Initials appear only
  after a failure, so they do not flash before every photo.
- **JavaScript off**: a missing photo shows the substitute, which the server sends. A failed one
  cannot be replaced; the greeting still names the friend.
- **A transparent photo**: `surface` shows through it, as today, never the initials.
- **No name but a photo**: the photo. **No name and no photo**: the ghost beside "Olá!".
- **An accent stored as a separate character**: stays with its letter and counts as one initial.
- **Letters of another alphabet**: used as they are, in the system font.
- **An `id` that does not end in a hexadecimal digit** (the database refuses it, but the fake
  records of `testing/fakeSaveFriendSignIn.ts:8` have one): the first fill, without an error.
- **Two friends with the same initials and color**: the name beside the picture tells them apart.
- **Text-only enlargement to 200%**: the circle stays 64 px. Initials may be clipped by it, but
  never cover the greeting, which is not cut off. Page zoom enlarges both.
- **180 px wide**: the circle keeps its size and the greeting wraps, as with a photo today.
- **High-contrast mode of the operating system**: the fill may vanish; border and initials stay
  visible. The ghost may look different.
- **Several avatars on one page**: the ghost uses no ids, so copies cannot clash.
- **Local development**: the test friends have no photo, so all four show initials (A, B, C, D with
  the names in the setup guide).

## Open questions / assumptions
The developer accepted this entry on 2026-12-24 when `visual-identity` was split, and chose the
cartoon cemetery direction. The backlog names colored initials only as an example. **Nothing below
has been decided by the developer**; each is a default to confirm at this Brief's Checkpoint:
1. **Initials, with a ghost only for a nameless friend.** Set aside: a ghost for everyone, closer to
   the theme but the same for all four; initials on a ghost or tombstone, where a friend's name on a
   grave may be unwelcome in this game.
2. **First and last word.** Set aside: one letter always; the first two words, which gives "JD" for
   João da Silva. Two letters can spell something rude; accepted among friends.
3. **Color from the `id`; friends may share one.** With four colors and four friends, about 9 groups
   in 10 have at least one shared color. Set aside: the friend's place in `ALLOWED_EMAILS`, which
   gives four different colors but changes when the list is reordered, gives none to a removed
   friend, and needs one more value from the server; and color from the name, which changes with it.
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
