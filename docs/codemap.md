# Codemap

> Index of the codebase, not documentation of it: the code is the source
> of truth. Updated 2026-12-23 by Artificer (scaffold).

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `styles/` | Design tokens | — |
| `prisma/` | Database schema history | — |
| `lib/logging/` | JSON log lines | — |
| `lib/config/` | Validated environment variables | — |
| `lib/draft/` (planned) | Draft rules as pure functions | — |
| `lib/contracts/` (planned) | Zod schemas of the API | `lib/draft/` |
| `lib/messages/` | Interface text in Portuguese | `lib/contracts/` |
| `lib/db/` | Database queries | `prisma/`, `lib/config/`, `lib/draft/` |
| `lib/auth/` (planned) | Identity of the signed-in friend | `lib/config/`, `lib/db/` |
| `hooks/` (planned) | Live season state by polling | `lib/contracts/` |
| `components/art/` (planned) | Shared visual assets | `styles/` |
| `components/draft/` (planned) | Draft room UI | `components/art/`, `hooks/`, see ¹ |
| `components/lists/` (planned) | Season lists UI | `components/art/`, see ¹ |
| `app/api/` | HTTP routes | `lib/*` except `lib/messages/` |
| `app/` | Pages | `components/*`, `styles/`, `lib/auth/`, `lib/db/`, `lib/messages/` |
| `testing/` | Test helpers: accessibility and contrast | — |
| `scripts/` | Project checks run by CI and the hooks | — |

¹ Also `lib/draft/`, `lib/contracts/`, `lib/messages/` and `styles/`; never `lib/db/`,
`lib/auth/` or `lib/config/`, which are server-only.

## Entry points
- `app/page.tsx` — placeholder; will be the sign-in page, sending signed-in friends to the season
- `app/seasons/[year]/draft/page.tsx` (planned) — live draft room
- `app/seasons/[year]/page.tsx` (planned) — the four lists, with captain choice
- `app/api/seasons/` (planned) — start a draft, read its state, pick, set a captain
- `app/api/picks/[id]/route.ts` (planned) — correct a pick's spelling
- `app/api/auth/[...all]/route.ts` (planned) — Google sign-in
- `app/api/health/route.ts` — health check

Commands, hooks and CI: `package.json` scripts, `.husky/`, `.github/workflows/`.

## External boundaries
- `lib/db/` — Postgres on Neon, through Prisma
- `lib/auth/` (planned) — Google sign-in, through Better Auth
