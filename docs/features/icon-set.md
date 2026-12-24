# Icon set

## Context
Icons are part of the rich look the app is built for (`docs/quest-brief.md`, "Scope"), and Quest
Brief criterion 14 wants the draft and list screens to share one set. This feature chooses the set,
gives it one entry point and puts the first icon on "Sair". It touches `components/art/`,
`components/auth/`, `styles/tokens.ts`, `package.json` and `.dependency-cruiser.cjs`.

## Scope
**The set**: Lucide, through the `lucide-react` package, pinned to an exact version. Its line icons
have rounded ends, which suits the cartoon look.

**One wrapper**, `Icon`, in `components/art/`. It is the only file that imports the package.
- It takes a `name` from a closed, typed list. A name says what the icon means in this app
  (`signOut`), not what it depicts.
- It always draws a decorative icon: hidden from assistive technology, no focus, no text.
- It takes the color of the text beside it, so it needs no color of its own.
- One size, 20 px: a new entry in `sizing`. An icon never shrinks or stretches.

**The first icon**: a door or frame with an arrow leaving it, on "Sair" in the signed-in and
unavailable views. It comes before the text, 8 px (`spacing.sm`) from it, vertically centered.

**What later features rely on** (`draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`,
`season-lists` and any later screen):
- The list holds only icons in use. The feature that needs an icon adds it, in the wrapper only,
  and its Brief says which control gets it and what it means.
- One meaning has one icon: an existing name is reused before a new one is added.
- An icon goes with a visible label. A Brief that wants an icon-only control says so, and the
  control carries the accessible name (UX/Frontend Guild, "Icons").
- Icons follow the visual direction: friendly, never gory.
- An icon in a color pair not measured yet adds its contrast row, at 3:1 or more.

## Out of scope
- **The Google button**: it keeps only Google's "G", which is not part of this set.
- **The test sign-in buttons**: they exist only in local development, and one icon repeated four
  times tells nothing. A minimum-scope choice.
- `draft-order`, `draft-picks`, `live-draft-room`, `captain-choice`, `season-lists`: choosing and
  adding the icons of their own screens. None is prepared here.
- `friend-avatar`: the substitute for a missing photo. No icon takes the photo's place.
- `welcome-illustration` (done): the drawing and the browser-tab icon stay as they are.
- `visual-theme` (done): the palette, fonts, button shape and focus ring stay as they are.
- Other icon sizes, animated icons, icons in headings or messages, and new interface text: a
  minimum-scope choice.

## Acceptance criteria
"By hand" results are recorded in `docs/accessibility.md`, on the built app.

1. **"Sair" has its icon.** In the signed-in and unavailable views, the "Sair" button contains
   exactly one icon, placed before the text. The text comes directly before `</button>`, with no
   element around it. Pressing the button, on the icon or on the text, still signs out.
2. **Decorative.** The icon has `aria-hidden="true"`, takes no keyboard focus and contains no text
   or title. The button's accessible name is exactly "Sair". The automated accessibility tests of
   the three views still pass.
3. **No other button changes.** Signed out, the page contains no icon from the set: the Google
   button still holds only the "G" and its text, and the test sign-in buttons only their text.
4. **One entry point.** `npm run lint:deps` fails when any file other than the wrapper imports
   `lucide-react`. The type check refuses a name that is not in the list. Every name in the list is
   used by the app.
5. **Size and color.** The icon is 20 x 20 px, from `sizing`, and its lines take the button's text
   color: `onPrimary` on `primary`, already measured at 7.8:1. `colors` does not change, and
   `npm run lint:project` passes with its rules unedited.
6. **Look and weight** (by hand). At 360 px and 1280 px, "Sair" shows the icon and the text side by
   side on one line, vertically centered, in a pill at least 48 px high, with no horizontal
   scrolling. The compressed JavaScript loaded by `/` grows by at most 5 kB over the build before
   this feature.

**Existing tests.** The icon is a second `svg` in the views that have "Sair". Only these lines, in
`components/auth/illustrationPlacement.test.tsx`, may change:

| Line | Asserts now | Change allowed | Stays asserted |
| --- | --- | --- | --- |
| 71-72 | `main` holds one `svg` at any depth | Count only direct children of `main` | Exactly one |
| 81 | The drawing is `main`'s first `svg` | Take the last child of `main` | Line 84, unedited |

Lines 73-74 stay: that one drawing is the last element of `main` and is hidden. The exact count of
icons moves to the new tests of criteria 1 and 3.

Every other assertion holds unedited, including:
- `app/testSignInPage.test.tsx:108`: signed out, with the test buttons, `main` has one `svg`;
- `app/page.test.tsx:69, 78-83`: nothing has the role `img`, and "Sair" adds no text but its own;
- `>Sair</button>` in the markup: `app/friendRecordsUnavailable.test.ts:45`,
  `app/friendRecordsEdgeCases.db.test.ts:70, 128`, `app/googleSignIn.test.ts:46`,
  `app/testSignIn.db.test.ts:51` and `app/testSignInEdgeCases.db.test.ts:88`;
- `app/friendRecordsUnavailable.test.ts:47-58` and `app/friendRecordsEdgeCases.db.test.ts:71-81`:
  the markup has no `@` and no `<link`, so no license comment or icon file reaches the page;
- `components/auth/authViews.test.tsx:99-135, 180, 276-286`: measured color pairs, one child in the
  Google button, and `url()` only for the Google logo;
- `components/auth/illustrationPlacement.test.tsx:91-94`: the rule `.view > svg` places the drawing.
  The icon is not a direct child of the view, so the rule does not reach it.

## Edge cases
- **Text enlarged to 200%**: the button grows with its text; the icon stays 20 px, centered.
- **180 px wide**: icon and text stay on one line, and nothing is cut off.
- **A long label wraps** (a test sign-in button with a long name): the text stays centered in the
  button, as today. A later button with an icon keeps the icon at its full size.
- **High-contrast mode of the operating system**: the icon takes the color of the button's text.
- **JavaScript off or still loading**: the icon is already in the page the server sends.
- **The same icon twice on one page**: no ids, so copies cannot clash.
- **Photo missing or failed**: "Sair" and its icon do not change, and no icon appears by the name.

## Open questions / assumptions
Decided by the developer on 2026-12-24: this entry as one feature, split from `visual-identity`.
No other preference was stated.

Defaults to confirm at this Brief's Checkpoint:
1. **Set: Lucide** (`lucide-react` 1.96.0, ISC, no runtime dependencies, published 2026-12-23,
   accepts React 19). Set aside:
   - Phosphor (`@phosphor-icons/react` 2.1.10, MIT): the closest rival, as its filled and two-tone
     styles may look more playful. Its registry entry last changed in May 2025.
   - Tabler (`@tabler/icons-react` 3.61.0, MIT): a similar line style, plus a second package.
   - Heroicons (`@heroicons/react` 2.2.0, MIT): a more sober look.
2. **Package, not copied SVG files.** Updates arrive through Dependabot, and adding an icon is one
   edit. Set aside: copying each SVG, which avoids a dependency and any browser code but needs an
   entry in `THIRD_PARTY_NOTICES.md` and care by hand. It is the fallback if criterion 6 fails.
3. **Only "Sair" gets an icon now**, so the visible change is small: the feature mostly prepares the
   draft screens. Set aside: icons on the test sign-in buttons too; and building the set together
   with the first draft screen, which makes that feature larger.
4. **No icons prepared for later screens.** Set aside: adding likely ones now (crown, pencil,
   check), which guesses at screens that have no Brief yet.
5. **Icon before the text.** Set aside: after it, which breaks the tests on `>Sair</button>`.
6. **One size, 20 px, and the set's own line thickness.** Set aside: 24 px, or thicker lines for a
   bolder cartoon look. Best judged on screen, at the Checkpoint after the implementation.
7. **Labels stay visible.** Set aside: an icon-only "Sair", harder to understand.
8. **5 kB limit**: Herald's figure, meant to catch the whole set being shipped by mistake.

For Artificer to confirm before relying on it; none of it was checked:
- That the set has a suitable "sign out" icon (from memory, `LogOut`), and icons for likely later
  needs: crown, pencil, check, dice or shuffle. If the first is missing, stop and report.
- Whether the package draws its icons on the server or needs browser code, and that a named import
  brings in only the icons used. If criterion 6 fails, stop and propose the fallback in default 2.
- Whether the package hides its icons from assistive technology and focus by itself. The wrapper
  must guarantee both either way.
- That 1.96.0, one day old when chosen, passes `npm audit` and installs with React 19.3.1.

Also for Artificer: `components/auth/authViews.test.tsx` is at its line limit, so new tests go in
another file. Update `docs/codemap.md`: `components/art/` now also holds the icon wrapper.

Owed to `docs/architecture.md` (Loremaster), not edited here: "Decisions that may need revisiting"
(line 248) says the icon set is not chosen. Default 1 settles it, once confirmed.
