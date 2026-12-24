# Visual theme

## Context
A rich, playful look is a main reason for building the app (`docs/quest-brief.md`, "Scope"). This
feature replaces the default colors and heading font for every screen, and gives the three views of
`/` their final look. It supplies the palette half of Quest Brief criterion 14. It touches
`styles/`, `components/auth/`, `app/layout.tsx` and `app/globals.css`.

**Direction, chosen by the developer on 2026-12-24**: a cartoon cemetery at night. Dark background,
moonlight, one or two vivid accents, and a hill as the recurring motif ("lomba" means a slope).
Spooky but friendly, never gory.

## Scope
**Palette** (`colors` in `styles/tokens.ts`; the existing roles stay, five are added):

| Role | Value | Used for |
| --- | --- | --- |
| `background` | `#14122B` | Night sky |
| `surface` | `#25214A` | Hill, message box |
| `text` | `#F3F0FF` | Main text |
| `textMuted` | `#B4AEDB` | Secondary text |
| `border` | `#3D3768` | Decorative lines only; too faint to mark an edge |
| `borderStrong` | `#8A82BD` | Edges that matter, such as the message box |
| `primary` | `#FF8A3D` | Pumpkin orange: main buttons |
| `onPrimary` (new) | `#14122B` | Text on `primary`; `text` is unreadable there (2.1:1) |
| `moon` (new) | `#FFE08A` | Moon, photo border, focus ring |
| `danger` | `#A3243B` | Not used yet; a fill under `text` (6.5:1), never a text color |
| `success` | `#5FD38D` | Not used yet; on `background` (9.7:1) or `surface` (8.0:1) |
| `warning` | `#FFD23F` | Not used yet; on `background` (12.6:1) or `surface` (10.4:1) |
| `googleFill` (new) | `#FFFFFF` | Google button only |
| `googleStroke` (new) | `#747775` | Google button only |
| `googleText` (new) | `#1F1F1F` | Google button only |

**Heading font**: Grandstander, bold (700), for every `h1`. It is served by the app itself, with the
system font as fallback. `typography` gains a heading family; body text keeps the system font.

**The three views of `/`** (signed out, signed in, unavailable) share one look:
- One column, centered, at most 480 px wide. The text inside stays left-aligned.
- **Scene, drawn only in CSS**: a full moon in an empty band at the top, and one plain hill along
  the bottom of the page. It has no other element. Content starts below the moon's band and may
  pass over the hill, never over the moon.
- Messages sit in a `surface` box with a `borderStrong` edge.
- "Sair" is `onPrimary` on `primary`. All buttons on `/` are pill-shaped (`radius.pill`).
- The friend's photo is a 64 px circle with a 3 px `moon` border, beside the greeting.
- A visible focus ring in `moon`, separated from the button by a gap.

**Google sign-in button**, following Google's custom button rules, light theme: `googleFill`,
1 px inside `googleStroke`, `googleText`, Google Sans Medium 14/20, and Google's standard full-color
"G" to the left of the text. Padding: 12 px before the logo, 10 px between logo and text, 12 px
after the text. The "G" is Google's own asset, used unmodified; it is not part of `icon-set`.

**Tokens**: spacing, text sizes, existing radius values and the 48 px touch target do not change.
New sizes (photo, moon, widths of borders and ring, column, Google padding) are added to `sizing`.
`tokens.ts` keeps its five exports. Its opening comment names the old slug and is rewritten.

**What later features rely on**: `live-draft-room`, `season-lists` and `captain-choice` use these
roles and the heading font, and add a contrast test row for each new pair they use.

## Out of scope
- `welcome-illustration`: anything drawn beyond the moon and the plain hill (tombstones, ghosts,
  trees, stars, characters), any illustration file, `components/art/` and the browser-tab icon. That
  feature may place its drawing on this hill. The CSS scene does not count as the illustration that
  Quest Brief criterion 14 asks for.
- `icon-set`: the set, its wrapper and icons on "Sair" or any other button.
- `friend-avatar`: any substitute for a missing or failed photo. Until then, `friend-records`
  criterion 8 holds in full: nothing takes the photo's place.
- `live-draft-room`, `season-lists`, `captain-choice`: applying the theme to their own screens.
- A light theme, a theme switch, animation and sound: a minimum-scope choice.
- Nicknames, new interface text and any change to when a view, message or photo appears.

## Acceptance criteria
Ratios use `testing/contrastRatio.ts`. "By hand" results are recorded in `docs/accessibility.md`.

1. **Every pair in use is measured.** The palette holds the values above, and
   `styles/tokens.test.ts` has a named row for each pair below. Text needs 4.5:1, the rest 3:1.

   | Kind | Pair | Expected |
   | --- | --- | --- |
   | Text | `text` on `background` / `surface` | 16.3 / 13.4 |
   | Text | `textMuted` on `background` / `surface` | 8.7 / 7.2 |
   | Text | `onPrimary` on `primary` | 7.8 |
   | Text | `googleText` on `googleFill` | 16.5 |
   | Edge | `primary` on `background` / `surface` | 7.8 / 6.4 |
   | Edge | `googleFill` on `background` / `surface` | 18.2 / 15.1 |
   | Edge | `borderStrong` on `background` / `surface` | 5.2 / 4.3 |
   | Focus, photo border | `moon` on `background` / `surface` | 14.1 / 11.7 |

   The stylesheets of `/` use no other color pair: in particular, no `text` on `primary`.
2. **Heading font.** Every `h1` on `/` uses the heading family, and body text does not. "Olá, João
   Conceição!" shows every letter in Grandstander (by hand). The built app's HTML and CSS name
   neither `fonts.googleapis.com` nor `fonts.gstatic.com`, and loading `/` signed out makes no
   request to a Google host.
3. **Google button.** Signed out, `/` has one button with the accessible name "Entrar com o Google".
   It contains one "G", hidden from assistive technology, before the text. Its colors, font, text
   size, logo and padding are those in "Scope", and it is at least 48 px high.
4. **Focus.** Reached with the keyboard, every button on `/` shows a `moon` ring at least 3 px wide,
   with a gap of at least 2 px that shows the page behind it. No rule removes an outline without
   replacing it.
5. **Photo.** With a photo, `/` shows it as a 64 px circle with the `moon` border, cropped and not
   distorted, for a square, a wide and a tall file. With none, or after a failed load, no circle,
   border or gap remains.
6. **The three views at 360 px and 1280 px** (by hand). Each shows the moon and the hill, has no
   horizontal scrolling, and no text, photo or button overlaps the moon. This holds with a message
   shown and with a 60-character name. The scene adds no text, no element that assistive technology
   announces, and no image file. Automated accessibility tests of the three views still pass.

**Existing tests.** Only the `textPairs` table in `styles/tokens.test.ts:7-10` may change, and only
by gaining rows; its two rows and the 4.5:1 floor stay, and edge pairs get their own 3:1 table.
Every other assertion holds unedited, including:
- `styles/tokens.test.ts:19-25`: the published CSS variables;
- `testing/googleSignIn.harness.ts:102-103`: `<h1>` has no attribute, and the button's text comes
  directly before `</button>`, so the "G" goes first and the text is not wrapped;
- `app/page.test.tsx:58-98`: the photo shares the heading's parent; without a photo, the heading is
  alone in it, and `main` holds no text beyond the greeting and "Sair";
- all of `components/auth/*.test.tsx`, for behavior.

## Edge cases
- **Short window, or a phone held sideways**: the page scrolls vertically; content may cover the
  hill, never the moon, and every button can be reached.
- **Tall desktop window**: the hill stays at the bottom edge, with no strip of another color below.
- **Heading font fails to load or is still loading**: headings show in the system font at once.
- **A name with letters Grandstander lacks** (Cyrillic, emoji): those letters use the system font.
- **A name of 60 characters without spaces**: wraps inside the column, as today.
- **A transparent photo**: `surface` shows through it, inside the circle.
- **Text enlarged to 200%**: nothing is cut off, and buttons grow with their text.
- **High-contrast mode of the operating system**: the scene may vanish; buttons, their text and the
  focus ring stay visible.
- **Previews without Google credentials**: the button looks the same; its behavior is unchanged.

## Open questions / assumptions
Decided by the developer on 2026-12-24: the split of the former `visual-identity` entry into four
features, and the visual direction.

Defaults to confirm at this Brief's Checkpoint:
1. **Palette**: indigo night, pumpkin orange buttons, moon yellow details. Set aside: slime green or
   violet as the button color. Any replacement must meet the ratios in criterion 1.
2. **Heading font**: Grandstander, rounded and hand-lettered in style. Set aside: Baloo 2 (softer,
   less spooky), Luckiest Guy (all capitals, so names lose their case), Creepster (a horror look).
   Not judged on screen yet.
3. **Single dark theme**, whatever the device prefers. Set aside: a light version, which doubles the
   pairs to check.
4. **System font for body text.** Set aside: a second bundled font, a larger download.
5. **Moon and hill in this slice.** Set aside: a plain background until `welcome-illustration`.
6. **Photo**: 64 px circle, up from a 48 px square. Set aside: keeping 48 px, or a tombstone frame.
7. **Google names stay; no nicknames.** Set aside: a nickname field, a feature of its own.
8. **Google button, light theme.** It stands out most on the dark sky. Set aside: Google's dark
   (`#131314`) and neutral (`#F2F2F2`) themes, and a text-only button in `primary`, as today, which
   does not follow the rules.
9. **Google button, 48 px high**, for this app's touch target. Resolved on 2026-12-24: Google's
   branding page asks for the gradient "super G" and states no fixed height or logo size.
10. **Google button text stays "Entrar com o Google".** Localizing is allowed; whether Google
    prefers another Portuguese wording was not checked.
11. **Google Sans for that button only**, served by the app, at the cost of one more font file. Set
    aside: the system font, a deviation from Google's rules.

For Artificer to confirm before relying on it:
- The rules were read on 2026-12-24 at https://developers.google.com/identity/branding-guidelines.
  Take the "G" and its size from there. **Shipped as a PNG, not SVG**, approved by the developer on
  2026-12-24: the SVG Google publishes draws its colors with `foreignObject`, which not every
  engine renders inside an image. The file is `components/auth/googleG.png`, unmodified from
  Google's sign-in SDK (`THIRD_PARTY_NOTICES.md`). It is a file, not hex values in a component,
  which the style scan refuses. Do not change the scan.
- Grandstander and Google Sans are in the installed `next/font/google` list; Grandstander has the
  `latin` and `latin-ext` subsets. Their open licenses are from memory: check both at the source.
- `next/font` downloads Google fonts at build time. If that is unreliable in CI, commit the files
  and use `next/font/local`. Load fonts in `app/layout.tsx`, not in a view, so the page tests, which
  run outside Next.js, are unaffected.
- The ratios were calculated by hand; the unit test is the authority. If one falls below its floor,
  stop and report instead of changing the floor.
