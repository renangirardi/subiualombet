# Pick announcement: name and photo

## Context
The announcement of `pick-announcement` shows its texts all alike. The developer asked on 2026-12-27
for the picked name to stand out and for a tiny photo of who picked last, in line with the rich look
of `docs/quest-brief.md`, "Scope". It touches `components/draft/`, `components/art/` and `styles/`.

## Scope
**Only the look of the dialog changes.** The latest pick listed is the **highlight**:

| Part | Look |
| --- | --- |
| Photo | `FriendAvatar`, 32 px, to the left of the highlight's text |
| "Caio escolheu:" | Size `md`, regular, in `text` |
| "Pelé" | On its own line below: size `2xl`, weight 700, in `moon` |
| The turn, or the end of the draft | Below all picks: size `md`, regular, in `text-muted` |

- **One pick**: the highlight, then the turn.
- **Several**: "Novas escolhas:", then the list in turn order, as today. Its last line is the
  highlight. The earlier ones are plain lines, "Ana escolheu: Zico", with no photo.
- **A small size of `FriendAvatar`**: a 32 px circle with the same `moon` border and fills, and
  initials of size `xs` (12 px), weight 700. The substitute and the ghost take it too. Everywhere
  else the picture stays at 64 px.
- The photo is decorative. The dialog's name is still "Caio escolheu: Pelé" or "Novas escolhas:",
  and its description the rest, without the initials.

**Statements this feature amends**; everything else there stands:

| There | From now on |
| --- | --- |
| `pick-announcement`, "Out of scope": no photos in the dialog | One, of who picked last |
| `pick-announcement`, "Existing tests": no element for the name | The highlighted name has one |
| `friend-avatar`, "Scope": one size exists, 64 px | Also 32 px, in the announcement only |

## Out of scope
- New words, animations, sounds, new colors, or a photo on every line.
- When the dialog opens, waits and closes, its focus, and what is read out: `pick-announcement`.
- The board, the other dialogs, `/`, and the lists. `notifications` keeps its own signals.

## Acceptance criteria
1. **One pick.** With Caio's "Pelé" announced, the dialog has one picture, Caio's, and "Pelé" in an
   element of its own, styled as in the table. An own pick saved elsewhere moves neither.
2. **Several.** With Caio's "Pelé" and Ana's "Zico", only the last line has a picture, Ana's, and a
   highlighted name, "Zico". When Ana's pick arrives with Caio's announcement open, the highlight
   goes from his to hers; when hers is deleted, it goes back. The dialog element stays the same, and
   the focus stays on "Continuar".
3. **The picture.** The small size is 32 px with 12 px initials, from tokens. With no photo, or one
   that fails, it shows the initials; with no name either, the ghost. A new photo address shows
   under the open dialog, with nothing read out. Pictures elsewhere keep 64 px.
4. **Same words, and usable.** The dialog's texts, name and description are those of today, with no
   initials in them. Automated accessibility tests pass with 1 and with 15 lines. By hand, results
   in `docs/accessibility.md`, at 360 px and 1280 px, with 60-character friends' names and an
   80-character pick without spaces: the name wraps, nothing scrolls sideways, the photo keeps its
   shape, and with 15 lines "Continuar" is in sight. In forced colors the name still stands out.

**Existing tests**, read and not run. All in `components/draft/`, unless a path is given. The test
friends have no photo, so their initials enter the `textContent` of whatever holds the picture, and
the highlighted name is found twice, on the board and in the dialog. **Only these change:**

| Test | What changes | What stays asserted |
| --- | --- | --- |
| `testing/announcement.harness.ts:12-16` | `shown` leaves out `aria-hidden` parts | All its texts |
| `Announcement.test.tsx:61-63` | Lines read the same way | The two lines, exact |
| `liveAnnouncements.test.tsx:44-45` | `shownInDialog` reads the same way | Every text, exact |
| `captainLink.test.tsx:40` | Dialog read the same way | Its text, exact |
| `correctionFromListLive.test.tsx:234` | The same | Its text, exact |
| `currentRoundLive.test.tsx:69, 178` | The same | Its text, exact |
| `LiveDraft.test.tsx:84, 116, 186, 222` | Name sought outside the dialog | On the board; in 5 s |
| `components/art/friendAvatarEntryPoint.test.tsx:149` | One more prop: size | No email or `id` |
| `styles/tokens.test.ts:7-17` | One more row: `moon` on `surface`, as text | Every pair, at 4.5:1 |

What tests that hold ask of the code: the picture is outside the `p` that names the dialog
(`Announcement.test.tsx:54`); no new `p` or `li` (`shown`); no `<b>` (`Announcement.test.tsx:91`);
`ToldPick` keeps its three fields (`lib/draft/announcement.test.ts:100-104, 123-125`); the 64 px
rules stay as they are (`FriendAvatar.test.tsx:88-97`, `FriendSubstitute.test.tsx:149-159`).

## Edge cases
- **Many lines on a low screen**: the dialog scrolls inside, as today, and opens at its top. The
  highlight, being last, may then be below the fold. It takes many picks missed at once.
- **Two picks in a row by Bia**: only the later one is highlighted, with her photo.
- **A photo that failed** may be tried once more when the highlight moves to another line.
- **Enlarged text**: the circle keeps its size and may clip the initials; the name is beside it.
- **Forced colors**: the substitute may lose its fill. The name loses its color, and stands out
  by size and weight.

## Open questions / assumptions
Decided by the developer on 2026-12-27, from a preview of both colors: the name in `moon` (4).
Herald's other defaults were all confirmed then, at this Brief's Checkpoint:
1. **"The chosen name" is the famous person's**, not the friend's. Set aside: highlighting both.
2. **With several picks, only the last has photo and big name.** Set aside: a photo on every line,
   or the latest pick on top, which breaks the turn order.
3. **32 px photo, with the initials or ghost as substitute.** Set aside: 24 px, too small for
   initials; no picture when there is no photo.
4. **The name in the moon's yellow, 24 px bold.** Set aside: the text color, or the heading font.
5. **The turn is quieter, also on one's own turn.** Set aside: "Agora é a sua vez!" in full color.

For Artificer: find the player on the board by the pick's number. Name the size in `sizing`. Update
`docs/codemap.md`. **Size**: four criteria and no new module or screen, so one pass.
