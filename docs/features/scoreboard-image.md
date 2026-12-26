# Scoreboard image

## Context
The friends live in a WhatsApp group (`docs/quest-brief.md`, "Problem"), and the scoreboard is what
they will want to show there. This feature turns the section of `scoreboard` into a picture. It
touches `app/seasons/[year]/`, `components/art/`, `components/draft/`, `lib/draft/` and
`lib/messages/`. No route, migration, dependency, storage or upload.

## Scope
**The button.** On `/seasons/[year]`, right after the section "Placar", whoever sees the scoreboard
has the button "Criar imagem do placar". It opens a dialog that makes the image, shows it, and
offers to share or download it. Nothing leaves the browser until the friend does one of the two, and
the app itself sends nothing to WhatsApp.

**What the image counts.** The image goes to a group where someone may not have chosen a captain,
so what its maker may see is not the measure:

| Captains of that draft | Points in the image, whoever makes it | Who won, once the year is over |
| --- | --- | --- |
| At least one of the four not chosen | Every death counts 1: the **reduced** image | Not said |
| All four chosen | A captain counts 2: the **full** image | Said |

- The reduced image is the same whichever captains were chosen. Order, places, ties, highlight and
  sentences all come from the reduced points, and one sentence says that the extra points are
  missing. It does not say who has yet to choose.
- So a friend who has chosen, or who is not a player, may see more points on the page than in the
  image. While the image is reduced, the dialog tells them why.
- Points, order, places and the end of the year otherwise follow `scoreboard`.

**What the image has**, from top to bottom:
1. "subiualombet" and "Placar de 2027";
2. the date of the points: the day in São Paulo when the server built the page, not the day of the
   press. An image does not change once sent, and an old page must not pass for a new one;
3. the sentence on who is ahead or who won;
4. the four friends in order, each with picture, name, place and points, with those in first place
   highlighted as on the page. With no recorded death there is no place and no highlight;
5. the sentence on the rules.

It has no picked name, death, captain, email or address of the app.

**The file** is a PNG of 1080 x 1350 px, `placar-2027.png`, in the app's night colors and fonts. A
friend's name longer than 40 characters is cut to 39 and "…", in the sentence too, never in the
middle of an emoji or accented letter. Other text wraps, breaking a long word if needed.

**Pictures.** Each is the friend's Google photo or, as on the page, the substitute with initials or
the ghost. The browser only lets a photo into an image if the photo's host allows it, so the photo
is asked for that way (CORS, no cookies), still with no referrer and from its own host. A photo that
is refused, fails or takes too long becomes the substitute. Photos and fonts together have 5
seconds; then the image is made with what has arrived, and the system font if needed.

**The dialog**:

| State | What it shows | Buttons |
| --- | --- | --- |
| Making the image | "Preparando a imagem…" | "Voltar" |
| Ready | The image, "Confira antes de enviar." and, if it applies, the note on points | All |
| Could not be made | The message | "Tentar de novo", "Voltar" |

- "All" is "Compartilhar", where the browser can share an image file; "Baixar imagem", always; and
  "Voltar".
- **"Compartilhar"** opens the device's own share sheet with the file alone, where the friend picks
  WhatsApp and the group. Closing the sheet without sending is not an error: nothing is said. Any
  other failure shows a message, and the image can still be downloaded. While the sheet is open,
  another press does nothing.
- The dialog stays open after sharing or downloading. "Voltar" and Escape close it in any state,
  and focus goes back to the button that opened it. An image that is ready after that is dropped.
- Focus starts on "Voltar" and does not move when the image is ready; the state is read out. After
  "Tentar de novo", focus goes to "Voltar".
- The dialog keeps the scoreboard it opened with. If the page changes behind it, a new image needs
  the dialog to be opened again. If the lists go, it closes.

**Interface text**, in `lib/messages/`; names, dates and 2027 are examples:

| Where | Text |
| --- | --- |
| Button on the page; dialog title | Criar imagem do placar; Imagem do placar |
| Making; ready | Preparando a imagem…; Confira antes de enviar. |
| Note on points | Na imagem, cada acerto vale 1 ponto até os quatro escolherem o capitão. |
| Note, next sentence | Assim, ela não entrega o capitão de ninguém. |
| Buttons | Compartilhar; Baixar imagem; Tentar de novo; Voltar |
| Could not be made | Não foi possível criar a imagem. Tente novamente. |
| Could not be shared | Não foi possível compartilhar. Baixe a imagem e envie pelo WhatsApp. |
| Image: title; date | Placar de 2027; Pontos de 15/01/2028 |
| Image, full: rules; sentence | Those of `scoreboard` for who has chosen |
| Image, reduced: rules, first sentence | Por enquanto, cada acerto vale 1 ponto. |
| Next sentence | O ponto extra dos capitães entra quando os quatro tiverem escolhido o seu. |
| Image, reduced, year running | Those of `scoreboard` with "sem o ponto extra dos capitães" |
| Image, reduced, year over | Quem venceu em 2027 aparece quando os quatro tiverem capitão. |
| Image, no death | Those of `scoreboard`: "Ninguém pontuou ainda." or "Zero a zero! […]" |

The preview's alternative text is all the text of the image, in the order above.

**Statement this feature amends**: `friend-avatar` says that `FriendAvatar` is the only way the app
shows a friend's picture. The image is now a second way, drawn in `components/art/` from the same
photo, initials, ghost and colors.

## Out of scope
- `scoreboard` (done): the points and the section, which do not change.
- `season-history`: images of past years as a set. Each year's page has its own button.
- `notifications`: sending anything by itself, or when someone dies.
- `unlisted-death`: people in no list, who are worth nothing.
- Choosing the WhatsApp group in the app, a caption, a link to the app or a link preview.
- Images of the lists or of the draft; other sizes, themes or formats; copying to the clipboard.
- Telling who made or shared an image, or taking back one already sent, which is impossible.

## Acceptance criteria
Friends, draft order, turns, captains, deaths and Eva are those of the example in
`docs/features/scoreboard.md`: Ana, Duda and Bia have captains (turns 2, 3 and 4), Caio has none.
Points date: 15 January 2028. "By hand" results go in `docs/accessibility.md`.

**The example**:

| | Reduced: Caio has no captain | Full: Caio's captain is turn 1 |
| --- | --- | --- |
| Top | subiualombet / Placar de 2027 | The same |
| Date | Pontos de 15/01/2028 | The same |
| Sentence | Quem venceu em 2027 aparece […] | Venceram em 2027: Caio, Ana e Duda. |
| 1 | Duda, 1º lugar, 2 pontos | Caio, 1º lugar, 2 pontos |
| 2 | Caio, 2º lugar, 1 ponto | Ana, 1º lugar, 2 pontos |
| 3 | Ana, 2º lugar, 1 ponto | Duda, 1º lugar, 2 pontos |
| 4 | Bia, 4º lugar, 0 pontos | Bia, 4º lugar, 0 pontos |
| Highlight | Nobody | Caio, Ana and Duda |
| Rules | Por enquanto, cada acerto […] | Cada acerto vale 1 ponto. Se for o capitão, vale 2. |

1. **What it says.** The example gives exactly its table. On 31 December 2027 the sentences are "Na
   frente, sem o ponto extra dos capitães: Duda." and "Empatados na frente: Caio, Ana e Duda." With
   no death, the four are in draft order with "0 pontos", no place and no highlight, with each of
   the two sentences. The text drawn and the alternative text are the same, in the same order.
2. **No hint of a captain.** While one of the four has no captain, Caio, Ana, Bia and Eva get the
   same image content, and it is identical whether Ana's captain is turn 2 (dead) or 18 (alive) and
   Duda's 6 (dead) or 3 (alive), both while the year runs and after it. With all four chosen, those
   captains do change the content. Ana and Eva see the note on points only with a reduced image;
   Caio, before his choice, never does.
3. **Always an image.** With a photo that loads, one refused, one that never answers and a friend
   with none, the image waits 5 seconds at most and has one photo and three substitutes. Photos are
   asked for with CORS and no referrer. A font that never loads does not stop it. If the image
   cannot be made, the message shows and "Tentar de novo" makes it.
4. **Share and download.** "Compartilhar" is there only if the browser says it can share the file,
   and passes `placar-2027.png` and nothing else, once for two quick presses and with no wait
   between press and call. A closed sheet says nothing; another failure shows its message, and
   "Baixar imagem" still works. Without sharing, "Baixar imagem" is there and saves the same file.
5. **The dialog.** It opens from the button after the scoreboard, for Caio, Ana and Eva, and is not
   there without a scoreboard. Focus, Escape, "Voltar", late images and changes behind the dialog
   do as said above. Automated accessibility tests pass in each state of its table.
6. **Private and usable.** Making, sharing and downloading send nothing to the app's server and log
   nothing; the image content has no picked name or email. By hand, in Chromium, at 360 px and
   1280 px: nothing in the dialog overlaps or scrolls sideways, and all its buttons can be reached.
   The image, full and reduced, with four 80-character names without spaces, a tie of four and
   emoji: all text is inside it, nothing overlaps, and it can be read at the width of a phone.
   Also by hand, once published: a real Google photo appears, and an image reaches WhatsApp from an
   Android phone and an iPhone, or the result is written down as not tried.

jsdom draws no canvas, so criteria 1 to 4 check the content and the calls made to a stand-in.

**Existing tests.** Those of the page, scoreboard, friend's picture and icons were read or searched,
not run. **No existing assertion changes**, if the code respects these:
- `testing/scoreboard.harness.ts:3-4`: the section "Placar" ends right after its `</ol>`, so the
  button goes after the section, not inside it;
- `components/art/friendAvatarEntryPoint.test.tsx:93-101`: outside `components/art/`, no module
  draws an `<img>` with a computed address or imports the initials, the ghost or their styles. The
  preview and the drawing of pictures therefore go in `components/art/`;
- `components/art/iconEntryPoint.test.tsx:194-223`: a new icon is used by name in an `<Icon>`;
- `components/draft/scoreboardFlows.test.tsx`, `scoreboardA11y.test.tsx` and `CaptainRoom.test.tsx`:
  with no date given to `CaptainRoom`, there is no button;
- `app/scoreboardPrivacy.db.test.ts:41-63`, `app/deathPrivacy.db.test.ts:33-47`: what the server
  sends Caio does not depend on hidden captains. The page adds only the date to it;
- `lib/draft/scoreboard.test.ts`, `components/lists/Scoreboard.test.tsx`: the page's own points and
  sentences stay.

## Edge cases
- **A player who never chooses, or who left `ALLOWED_EMAILS` before choosing**: every image of that
  year stays reduced and names no winner, though the page names one to those who have chosen.
- **A page opened before the last captain was chosen** makes a reduced image until it is reloaded.
- **Comparing images**: a reduced one and a later full one show the difference that captains make,
  when all four may already see it.
- **A death undone after an image was sent**: the image stays wrong in the chat; its date helps.
- **A page left open past midnight, or into the new year**: the image has the page's date and
  sentence.
- **Two friends with the same name, or none**: told apart by picture. No name is "Amigo sem nome".
- **Letters or emoji the heading font lacks**: the system font, so they vary between devices.
- **Text such as `<b>x</b>`** in a name is drawn as text.
- **The browser kept the page's copy of a photo**, asked for without permission: the image's request
  may fail because of it. Then the substitute shows; to be looked for in the check by hand.
- **Sharing refused by the browser**, or an app that does not take images: the message, or whatever
  that app says. The app cannot know whether the image was sent.
- **JavaScript off**: the button does nothing. **Offline**: it works, with substitutes if needed.
- **Rollback to the previous version**: the button goes; nothing stored changes.

## Open questions / assumptions
**The developer asked for** an image of the scoreboard to share on WhatsApp, and nothing more.
Everything below is a proposed default, **awaiting confirmation** at this Brief's Checkpoint,
most consequential first:
1. **Until all four have a captain, the image counts every death as 1 and names no winner**, whoever
   makes it. Otherwise 2 points for one death would tell the group who the captain is. The cost: a
   friend who has chosen may see other points on the page, and one friend who never chooses keeps
   the year's images without a winner. Set aside: no image until all four choose; the maker's own
   points, with a warning, which leaves the secret to each friend's care.
2. **Names, photos and points leave the app**, for whoever the friend sends them to, and cannot be
   taken back. The image has no lists, deaths, captains or address. Set aside: also showing who
   died, which explains the points but makes a fuller image; names without photos.
3. **The friend sends it, through the phone's share sheet**, after seeing it, or downloads it. Set
   aside: sharing with no preview, one press fewer, but the image may not be ready in time and the
   friend does not see what goes; only downloading.
4. **The image is made in the browser.** If Google's host refuses its photos, all four appear as
   initials; whether it does was not verified. Set aside: making it on the server, which would fetch
   the photos there and need a new route.
5. **Whoever sees the scoreboard can make the image**, a friend who is not a player included. Set
   aside: players only.

**Smaller defaults, awaiting confirmation with them:**

6. **Portrait, 1080 x 1350 px**, which fills a phone's chat well. Set aside: square; a tall story.
7. **The date of the points is in the image.** Set aside: also the time.
8. **Names cut at 40 characters, and 5 seconds for photos and fonts**: Herald's figures.
9. **One new icon, for sharing**, on the page's button and on "Compartilhar". Set aside: no icon.
10. **The wording above.**

**Size**: six criteria, one new module in `lib/draft/`, one dialog, no new screen or route: one
pass. Sharing and downloading are two ends of the same image, so a split would not help.

**Files shared with `correction-from-list`**, built at the same time and read here in its Brief
only. Neither needs the other. The second to merge takes `main` in and runs every check again:

| File | What each changes | The second one |
| --- | --- | --- |
| `lib/messages/messages.ts` | Here a new group; there `correction`, `pick` | Keeps both |
| `docs/codemap.md`, `docs/accessibility.md` | One entry or section each | Keeps both |
| `docs/feature-backlog.md`, `.quest-progress.json` | Each its own entry | Keeps both |
| `components/draft/ConfirmDialog.tsx` | Only there; not used or changed here | Takes it |

For Artificer:
- Put the image's content in a pure `lib/draft/scoreboardImage.ts`: it takes the `OverView`, whether
  the year is over and the date. The image is full when every friend in `friends` is `chosen`.
- For a reduced image, give `scoreboard()` a view with every `captain` null **and `own` as
  `{ names: [] }`**. With the captains alone removed, a maker who has chosen, or is not a player,
  would still get a "won" verdict from reduced points.
- Pass the page's `today` to `CaptainRoom` as an optional prop. The dialog goes in
  `components/draft/`, on `useModal`. `components/art/` gets plain text and pictures, no `OverView`.
- Make the file before the press: browsers allow sharing only right after one.

Owed to `docs/architecture.md` (Loremaster): "Room left for later features" (built, in the browser),
"Access and privacy" (what leaves the app is bound by what every friend may see, and photos are also
asked for with CORS), and what the earlier Briefs list at their ends.
