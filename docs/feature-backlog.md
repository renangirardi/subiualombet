# Feature backlog

Candidate features for this Quest, in loose one-to-two-sentence
form — not full specifications. Written by Herald in Vision Mode
during `/quest-embark`, and added to by Herald in Feature Brief
Mode whenever `/quest-forge <feature>` forges a feature that
wasn't already listed here. See the Product/Ideation Guild,
"Feature backlog format," for the full rule this file follows.

Each entry: one to two sentences, tagged with a status.

- **Status values**: `planned` (not yet forged) | `in-progress`
  (a `/quest-forge` invocation is under way) | `done`
  (implemented, tested, and reviewed).

## Entries

### First version (v1)

- **google-sign-in** (`done`): Each of the four friends enters with their own Google account.
  Anyone else is kept out, so the game stays private.
- **friend-records** (`done`): The app remembers each friend who has signed in, with their
  current Google name and photo. The draft needs all four before it can start.
- **test-sign-in** (`done`): In local development only, the developer can enter as any of
  four made-up friends, to try a whole draft alone. The published app never offers or accepts it.
- **draft-order** (`done`): Once all four friends have signed in, any of them can start the
  year's draft from `/`. The app draws one random order, saves it and shows it to all four.
- **draft-board** (`done`): A page for the year's draft shows the five rounds, reversed each
  time (snake draft), and whose turn is first. It is linked from `/`.
- **draft-undo** (`done`): A draft started by mistake can be undone, after a confirmation,
  only while it has no picks. It should be ready before the first real draft.
- **draft-picks** (`done`): On the draft page, friends take turns typing and confirming one
  famous name each until everyone has five, with no name picked twice. Once there is a pick, the
  draw can no longer be undone.
- **pick-correction** (`done`): The author of a pick can fix its spelling after it is saved, but
  nobody else can. A correction that matches another pick is refused.
- **live-draft-room** (`done`): On the draft page, picks, turns, corrections, undos and new
  draws show up on all screens without a reload, disturbing nothing a friend has in hand. This is
  the event the friends join on Discord.
- **live-home** (`done`): `/` shows friends signing in, the order appearing or going, and the
  end of the undo, without a reload. It reuses the polling of `live-draft-room`; see "Out of scope"
  in `docs/features/live-draft-room.md`.
- **captain-choice** (`done`): After the draft, each friend names one of their five picks as
  captain, which is worth double. The choice is confirmed first and cannot be changed.
- **season-lists** (`done`): A page shows all four lists side by side with captains marked,
  replacing the WhatsApp group description.
- **visual-theme** (`done`): The app gets its own colors and heading font, a cartoon
  cemetery at night, and the entry page gets its final look. A rich look is a main reason for
  building the app.
- **welcome-illustration** (`done`): The entry page shows the app's first illustration, with
  a matching browser-tab icon.
- **icon-set** (`done`): Buttons gain icons from one free set, shared by every screen. It
  should come before the first draft screen that needs icons.
- **friend-avatar** (`done`): A friend whose photo is missing or fails to load gets a drawn
  substitute, such as colored initials. It should come before the first draft screen with photos.

### Picks from a list

One request split in three, in this order; the developer approved the split on 2026-12-26.

- **name-register** (`done`): A page where any of the four friends sees a shared list of
  famous people's names and adds to it, one or many at a time.
- **pick-from-list** (`done`): On the draft page, a friend chooses the pick from that list,
  with a search, instead of typing it. A missing name can be registered on the spot; the server
  refuses a name that is not registered.
- **correction-from-list** (`done`): Correcting a saved pick also uses the list, so that no
  typed name gets around it.

### Up next: a better draft

The developer asked for these on 2026-12-26, to be built before the entries in "Later". They are two
entries because each one works on its own. The Brief of `pick-announcement` must settle how its
dialog fits the rule of `live-draft-room` that an update disturbs nothing a friend has in hand.

- **current-round-first** (`done`): On the draft page, the round being played stands out at
  the top of the list of rounds. The rounds already finished go to the bottom of the page.
- **pick-announcement** (`done`): Each time a friend picks a name, the other friends see a
  dialog such as "Caio escolheu: Pelé", with a button to continue.
- **pick-announcement-look** (`done`): In that dialog, the picked name stands out, with a
  tiny photo of the friend who picked last beside it. The developer asked for it on 2026-12-27.

### Extra rounds

A rule the developer asked for on 2026-12-31, split in two; they approved the split the same day. The
recommendation is to publish both together, before 2027-02-01, the first day a round could open.

- **extra-round** (`in-progress`): The app keeps rounds beyond the fifth and plays them on the draft
  page, in the same snake order. The extra names count in the lists, the deaths and the scoreboard,
  and nothing already recorded changes.
- **extra-round-opening** (`planned`): After a whole month without points, any friend can open an
  extra round, after a confirmation. It can be cancelled before its first pick.

### Later

- **name-removal** (`done`): A name registered by mistake can be removed from the shared
  list, after a confirmation. Picks already saved keep their name.
- **death-record** (`done`): Any friend can confirm the death of a listed person. The date is
  pre-filled with today and can be changed.
- **unlisted-death** (`done`): Friends can also record the death of someone who was not on
  the initial lists.
- **scoreboard** (`done`): Points per friend, with 1 for a correct pick and 2 for a correct
  captain. Friends tied for first place all win.
- **season-history** (`planned`): Past years stay available, with their lists and results.
- **notifications** (`planned`): Friends are told when something happens in the game, such as a
  confirmed death.
- **scoreboard-image** (`planned`): The scoreboard can be turned into an image to share on
  WhatsApp.
