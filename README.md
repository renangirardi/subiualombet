# subiualombet

A yearly celebrity death pool, drafted live by four friends.

The interface is in Brazilian Portuguese. Code, comments and documentation are in English.

Status: scaffold only. No feature is implemented yet.

## Quest Brief

[docs/quest-brief.md](docs/quest-brief.md)

## Getting started

Needs Node.js 26.

```bash
npm install
npm run dev
```

The app runs at <http://localhost:3000>. `/api/health` needs a database: copy `.env.example` to
`.env.local` and follow the [setup guide](docs/setup-guide.md), which also covers GitHub, Vercel,
Neon, Google sign-in and the uptime monitor.

## Development

| Command | What it does |
| --- | --- |
| `npm test` | Unit, component and database tests (the last need Docker) |
| `npm run check:ci` | Every blocking CI check that runs locally |
| `npm run format` | Formats the code |

`gitleaks` runs only in CI.

## Deployment

Not deployed yet. Every pull request gets its own Vercel preview once the project is connected
([setup guide](docs/setup-guide.md)).

## Architecture notes

- [Architecture](docs/architecture.md)
- [Codemap](docs/codemap.md)
- [Decision records](docs/adr/)

## Accessibility

[docs/accessibility.md](docs/accessibility.md)
