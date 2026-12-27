# subiualombet

A yearly celebrity death pool, drafted live by four friends.

The interface is in Brazilian Portuguese. Code, comments and documentation are in English.

**What it does**

- Each of the four friends signs in with their own Google account; nobody else gets in.
- A night-cemetery look, with each friend shown by their Google photo or initials.
- Any friend draws the year's draft order, and can undo the draw until the first pick.
- A draft board shows the 20 turns of the snake draft.
- During the draft, the round being played comes first, marked as current.
- The friends keep a shared list of famous people's names, added one or many at a time.
- Any friend can remove a wrong name from that list; saved picks keep theirs.
- The friend on turn searches that list, or registers a missing name, and confirms the pick; a name
  already picked is refused.
- A friend can correct the spelling of their own picks, also from the list.
- The home page and the draft page update by themselves as friends sign in, draw and pick.
- On the draft page, a dialog tells each friend what the others picked and whose turn it is, with the
  latest name large and a tiny photo or initials of who picked it.
- After the draft, each friend chooses one captain, and the choice is final.
- The four lists side by side, with captains marked.
- Any friend records the death of a listed person, with its date, and can undo the record.
- Deaths of people in no list can be recorded too, for no points.
- A scoreboard gives 1 point for each death in a friend's list, 2 for the captain's.

## Quest Brief

[docs/quest-brief.md](docs/quest-brief.md)

## Getting started

Needs Node.js 26.

```bash
npm install
npm run dev
```

The app runs at <http://localhost:3000>. It needs a database and the sign-in variables: copy
`.env.example` to `.env.local`, then follow the [setup guide](docs/setup-guide.md), which also covers
migrations, GitHub, Vercel, Neon, Google sign-in and the uptime monitor. To try a draft without four
Google accounts, see its section "Play the four friends on your computer". A draft accepts only
registered names, and a new database has none: see "The names of famous people" there.

## Development

| Command | What it does |
| --- | --- |
| `npm test` | Unit, component and database tests (the last need Docker or `TEST_DATABASE_URL`) |
| `npm run lint` | Lints the code |
| `npm run build` | Builds the app |
| `npm run check:ci` | Every blocking CI check that runs locally |
| `npm run format` | Formats the code |

`check:ci` also needs Docker running, or `TEST_DATABASE_URL` naming a disposable Postgres on
`localhost` or `127.0.0.1`, with no query string (the tests delete records). Without either, the
database tests are skipped and the coverage threshold fails.

`gitleaks` runs only in CI.

## Deployment

Production: <https://subiualombet.vercel.app>. Every pull request gets its own Vercel preview.
Merging to `main` does not change production until the new deployment is promoted
([setup guide](docs/setup-guide.md)).

## Architecture notes

- [Architecture](docs/architecture.md)
- [Codemap](docs/codemap.md)
- [Decision records](docs/adr/)

## Accessibility

[docs/accessibility.md](docs/accessibility.md)
