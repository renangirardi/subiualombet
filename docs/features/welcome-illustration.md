# Welcome illustration

## Context
A rich look with illustrations is a main reason for building the app (`docs/quest-brief.md`,
"Scope"). This feature supplies the illustration that Quest Brief criterion 14 asks for, and the
browser-tab icon. It builds on the night sky, moon and hill of `docs/features/visual-theme.md`. It
touches `components/art/` (new), `components/auth/`, `styles/tokens.ts` and `app/icon.svg` (new).

## Scope
**The scene**: a small, smiling ghost climbs the hill toward three crooked tombstones. It plays on
the app's name: "subiu a lomba", literally "went up the slope", is the family's way of saying that
someone died.
- Friendly, never gory: no blood, bones, corpse or weapon, and no frightened or suffering face.
- The tombstones are blank: no letters, names, dates or portraits, so they point at nobody.
- It does not move.

**The drawing** is one component in `components/art/`, an inline SVG drawn for this project. It
takes no props that change the picture, and any later screen may reuse it.
- Colors come only from the existing palette, through the CSS variables:

  | Part | Role |
  | --- | --- |
  | Ghost | `text` |
  | Ghost's eyes and mouth | `background` |
  | Tombstones | `borderStrong` |
  | Optional details, such as cracks and grass | `border`, `textMuted` |

- It is decorative: hidden from assistive technology, with no text.

**Where it appears**: in the three views of `/` (signed out, signed in, unavailable), as the last
item of the page.
- It takes its own room in the column, as the moon does, so it never lies under or over content.
- It is pushed to the bottom of the page and stands on the existing hill, tombstones on the side of
  the crest. The moon and the hill do not change.
- Its size is a new entry in `sizing`. It never exceeds the column.

**Browser-tab icon**: `app/icon.svg`, which Next.js links on every page by itself. It shows the same
ghost, simplified to head and face, in `text` on a `background` square with rounded corners. The
square is part of the icon, so it reads on light and dark tab bars.

## Out of scope
- `icon-set`: icons on buttons and the set they come from. The tab icon is not part of it.
- `friend-avatar`: any substitute for a missing photo. The drawing stays out of the greeting, so
  `friend-records` criterion 8 still holds.
- `live-draft-room`, `season-lists`, `captain-choice`: placing this or any other drawing there.
- `visual-theme` (done): the palette, the moon, the hill and the fonts stay as they are.
- Animation, sound and drawings that change with the state of the game: a minimum-scope choice.
- A phone home-screen icon, an installable app and a link-preview image: a minimum-scope choice.
- New interface text.

## Acceptance criteria
"By hand" results are recorded in `docs/accessibility.md`, on the built app.

1. **Shown in the three views.** Signed out, signed in and unavailable, `main` contains exactly one
   illustration, as its last element. In local development it comes after the test sign-in section.
   It shows one ghost and three tombstones, and nothing that "Scope" rules out (by hand).
2. **Decorative.** The illustration is hidden from assistive technology, cannot take keyboard focus
   and contains no text, title or description. It is not an `img` element and loads no file. The
   automated accessibility tests of the three views still pass.
3. **Palette only.** Every fill and stroke in the illustration is a `--color-*` variable of the
   roles in "Scope", `none` or `transparent`. `colors` in `styles/tokens.ts` does not change, and
   `npm run lint:project` passes with its rules unedited.
4. **Placement at 360 px and 1280 px** (by hand, three views). The ghost and all tombstones touch
   the hill; none floats in the sky or is cut off. No text, photo, button or moon overlaps the
   drawing, and there is no horizontal scrolling. This holds with a message shown, with a
   60-character name and with the test sign-in section.
5. **Tab icon.** The built `/` has one `<link rel="icon">`, and its address answers 200 with an SVG.
   Every color in the file equals the `text` or `background` value of `styles/tokens.ts`, which a
   test checks. The file has no text, script or outside address. At 16 px the ghost can be
   recognized on a light and on a dark tab bar (by hand).

**Existing tests.** None may change; every assertion holds unedited. Those closest to this feature:
- `app/page.test.tsx:61-62, 69, 74, 106`: the only `img` is the friend's photo, and nothing has the
  role `img`. Hence an inline SVG that is hidden from assistive technology.
- `app/page.test.tsx:77-80`: without a photo the heading is alone in its parent, and `main` holds no
  text beyond the greeting and "Sair". Hence no `<title>` and a place outside the greeting.
- `app/friendRecordsUnavailable.test.ts:47-58` and `app/friendRecordsEdgeCases.db.test.ts:71-81, 90,
  130`: the markup of `/` has no `<img` beyond the photo, no `@` and no `<link`.
- `components/auth/authViews.test.tsx:276-302`: the moon and the hill are empty CSS shapes, only the
  Google logo uses `url()`, and `main` carries the scene. Hence no CSS background image.
- `components/auth/authViews.test.tsx:99-135, 161-170`: colors are tokens, in measured pairs. The
  drawing holds no text, so it adds no pair there.
- `styles/palette.test.ts:6-24`: the palette is exactly these 15 colors. A new one would break it.
- `testing/googleSignIn.harness.ts:101-106`: the heading and the button's markup.

Scans that apply: `scripts/rules.mjs` refuses hex colors and lengths with units in `components/` and
`app/`. It also mistakes an SVG reference such as `#face` for a color, so the drawing uses no ids.
`scripts/checkProject.mjs` does not read `.svg` files, so criterion 5's test guards the icon's
colors instead.

## Edge cases
- **Short window, or a phone held sideways**: the page scrolls; the drawing comes after the content
  and never covers a button.
- **Tall desktop window**: the drawing stays at the bottom, on the hill.
- **180 px wide, or text enlarged to 200%**: the drawing shrinks with the column, in proportion.
- **High-contrast mode of the operating system**: the drawing may look different or vanish; text,
  buttons and the focus ring stay visible.
- **Photo missing or failed**: the drawing neither moves into the photo's place nor changes.
- **A browser that does not support SVG tab icons**: it shows its generic icon; nothing else breaks.

## Open questions / assumptions
Decided by the developer on 2026-12-24: this entry as one feature, split from `visual-identity`, and
the direction (cartoon cemetery at night, hill as the motif, friendly, never gory).

Defaults to confirm at this Brief's Checkpoint:
1. **Scene: a ghost climbing the hill toward three tombstones.** Set aside: four ghosts, one per
   friend (crowded at 360 px); tombstones alone (less friendly); bats, a bare tree or a gravedigger.
2. **Blank tombstones.** Set aside: "RIP" or joke epitaphs, which are interface text and would need
   Portuguese wording in `lib/messages/`.
3. **All three views.** Set aside: signed out only, which hides it from a friend whose 30-day
   session is active.
4. **Inline SVG drawn in the code.** It uses the palette, needs no download and no license. Set
   aside: an SVG or PNG file, which repeats the colors and meets the tests on images; CSS shapes,
   hard to draw a character with; a ready-made drawing from a free library, with a license to track.
5. **Below the content, on the hill.** Set aside: behind the content, where text would cross it; and
   above the heading, which pushes the sign-in button down on phones.
6. **Existing colors only.** Set aside: new ones, such as grass green, which need new roles.
7. **No animation.** Set aside: a floating ghost, which must respect the reduced-motion setting.
8. **Tab icon: the ghost's face on a night square.** Set aside: a tombstone (dull at 16 px); the
   moon over the hill (hard to tell from other icons); the letters "SL".
9. **Tab icon as one SVG file.** Set aside: a PNG that Next.js generates from the tokens
   (`app/icon.tsx`), which works in older browsers but is harder to test; and an extra
   `favicon.ico`. Which Safari versions show SVG tab icons was not checked.
10. **No phone home-screen icon.** Set aside: adding `apple-icon`, which must be a PNG or JPG.

The look can only be judged on screen: the developer should see the drawing and the icon before the
feature is approved, at the Checkpoint that follows the implementation.

For Artificer:
- Icon file rules: `app/api-reference/file-conventions/metadata/app-icons.md`, under
  `node_modules/next/dist/docs/`.
- Update `docs/codemap.md`: `components/art/` is no longer planned, and `components/auth/` uses it.

Owed to `docs/architecture.md` (Loremaster), not edited here: "Decisions that may need revisiting"
says the illustration source is not chosen. Default 4 settles it, once confirmed.
