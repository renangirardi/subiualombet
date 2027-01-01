# Codemap

> Index of the codebase, not documentation of it: the code is the source
> of truth. Updated 2027-01-01 by Artificer (extra-round-opening).

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `styles/` | Design tokens: the visual theme | — |
| `prisma/` | Database schema history | — |
| `lib/logging/` | JSON log lines | — |
| `lib/config/` | Validated environment variables | — |
| `lib/draft/` | Draft and death rules as pure functions, names included, and their types | — |
| `lib/names/` | The registered names: lines read, rows saved, order shown, search | `lib/draft/` |
| `lib/contracts/` | Zod schemas of the API | `lib/draft/` |
| `lib/messages/` | Interface text in Portuguese | — |
| `lib/friends/` | Friends' initials, from their names | — |
| `lib/db/` | Database queries | `prisma/`, `lib/config/`, `lib/draft/`, `lib/names/` |
| `lib/auth/` | Sign-in and friend's identity | `lib/config/`, `lib/db/`, `lib/logging/` |
| `hooks/` | Polled state, names asked, visible viewport | `lib/{contracts,draft,names}/` |
| `components/auth/` | Views of `/`, and their night look | `components/art/`, `styles/` |
| `components/art/` | Shared visuals, friend's picture included | `lib/friends/`, `styles/` |
| `components/draft/` | Draft, captain and death UI | `components/{art,lists}/`, `hooks/`, see ¹ |
| `components/lists/` | Scoreboard and four lists, captains and deaths | `components/art/`, see ¹ |
| `components/names/` | Name register UI, way in included | `components/{art,draft}/`, see ⁴ |
| `app/api/` | HTTP routes | `lib/*` except `lib/messages/`, `app/` |
| `app/` | Pages and their server actions | `components/*`, `styles/`, `lib/*` |
| `testing/` | Test helpers and fakes | `app/`, see ³ |
| `scripts/` | Project checks run by CI and the hooks | `lib/auth/`, `lib/messages/`, see ² |

¹ Also `lib/draft/`, `lib/contracts/`, `lib/messages/` and `styles/`, and `lib/names/` in
`components/draft/`; never `lib/db/`,
`lib/auth/` or `lib/config/`, which are server-only.

² `checkPublishedApp.mjs` loads `lib/auth/testCookie.ts` and `lib/messages/messages.ts` with plain
Node, so both must stay free of imports. It also starts the built app.

³ Also `components/{auth,draft,names}/`, `hooks/`, `lib/{auth,db,draft,messages,names}/`
and `prisma/`.

⁴ Also `lib/messages/`, `lib/names/` and `styles/`; never the server-only folders of ¹.

## Features
The files to open first.
- `draft-order` — `components/draft/DraftSection.tsx`, `components/draft/DraftOrder.tsx`,
  `components/draft/StartDraft.tsx`, `components/draft/useDraftStart.ts`
- `draft-undo` — `components/draft/UndoDraft.tsx`, `components/draft/useDraftUndo.ts`
- `draft-board` — `components/draft/DraftBoard.tsx`, `components/draft/DraftRound.tsx`,
  `components/draft/NoDraft.tsx`, `lib/draft/turnPosition.ts` (`boardRounds`: the order and state
  of the rounds), `lib/messages/roundMessages.ts`
- `draft-picks` — `components/draft/PickProvider.tsx`, `components/draft/useDraftPick.ts`,
  `components/draft/PickButton.tsx`, `components/draft/TurnLine.tsx`
- `pick-correction` — `components/draft/CorrectionProvider.tsx`,
  `components/draft/useCorrection.ts`, `components/draft/CorrectionDialog.tsx`,
  `components/draft/TurnCorrection.tsx`
- `correction-from-list` — `components/draft/CorrectionDialog.tsx`,
  `components/draft/NameList.tsx`, `components/draft/ConfirmCorrection.tsx`,
  `components/draft/useToldChange.ts`, `lib/names/searchNames.ts` (`offerForCorrection`),
  `app/correctPick.ts`
- `live-draft-room` — `components/draft/LiveDraft.tsx`, `hooks/useLiveSeason.ts`,
  `hooks/seasonPoller.ts`, `lib/draft/liveBoard.ts`, `components/draft/useLiveActions.ts`,
  `components/draft/Announcer.tsx`, `components/draft/LiveNotice.tsx`
- `pick-announcement` — `components/draft/Announcer.tsx`, `components/draft/useNewPicks.ts`,
  `components/draft/Announcement.tsx`, `lib/draft/announcement.ts`,
  `lib/messages/announcementMessages.ts`, `components/draft/announcement.module.css`
- `pick-announcement-look` — `components/draft/Announcement.tsx` (the highlight),
  `components/draft/announcement.module.css`, `components/art/FriendAvatar.tsx` (the small size)
- `live-home` — `components/draft/LiveHome.tsx`, `hooks/useLiveHome.ts`,
  `hooks/useLivePolled.ts`, `hooks/poller.ts`, `lib/draft/liveHome.ts`,
  `components/draft/useHomeActions.ts`, `components/draft/HomeAnnouncer.tsx`
- `captain-choice` — `components/draft/CaptainRoom.tsx`,
  `components/draft/OwnCaptainSection.tsx`,
  `components/draft/useCaptainChoice.ts`, `lib/draft/captain.ts`, `lib/db/captains.ts`,
  `components/draft/captain.module.css`
- `season-lists` — `components/lists/SeasonLists.tsx`, `components/lists/lists.module.css`,
  `lib/draft/captain.ts` (`overView`), `components/draft/CaptainLink.tsx` (the way in from `/`),
  `components/auth/NightView.tsx` (the wide page)
- `death-record` — `lib/draft/death.ts`, `lib/db/deaths.ts`, `app/changeDeath.ts`,
  `components/draft/DeathLists.tsx`, `components/draft/useDeaths.ts`,
  `components/draft/useDeathRecord.ts`, `components/draft/RecordDeathDialog.tsx`,
  `components/draft/ConfirmDeathUndo.tsx`
- `unlisted-death` — `lib/draft/unlistedDeath.ts`, `lib/db/unlistedDeaths.ts`,
  `app/changeUnlistedDeath.ts`, `components/draft/UnlistedDeaths.tsx`,
  `components/draft/useUnlistedDeaths.ts`, `components/draft/RecordUnlistedDialog.tsx`,
  `lib/messages/unlistedMessages.ts`
- `scoreboard` — `lib/draft/scoreboard.ts`, `components/lists/Scoreboard.tsx`,
  `components/lists/scoreboard.module.css`
- `name-register` — `components/names/NameRegister.tsx`, `components/names/useAddNames.ts`,
  `lib/names/readNameLines.ts`, `lib/names/nameSaving.ts`, `lib/db/names.ts`,
  `components/names/NamesLink.tsx` (the way in from `/`)
- `name-removal` — `components/names/useRemoveName.ts`, `components/names/NameList.tsx`,
  `components/names/NameSearch.tsx`, `components/names/FoundNames.tsx`,
  `components/names/ConfirmRemoval.tsx`, `app/nameActions.ts`, `lib/db/names.ts`,
  `lib/messages/removalMessages.ts`
- `pick-from-list` — `components/draft/PickList.tsx`, `components/draft/NameList.tsx` (the dialog,
  shared with corrections), `components/draft/PickSearch.tsx`,
  `components/draft/useRegisterName.ts`, `components/draft/usePickList.ts`,
  `lib/names/searchNames.ts`, `lib/draft/listClosing.ts`, `hooks/useRegisteredNames.ts`,
  `app/api/names/route.ts`
- `extra-round` — `lib/draft/turnPosition.ts` (turns beyond 20, `nextTurn`),
  `lib/draft/planPick.ts`,
  `app/readExtraFacts.ts` (year over, names outside the lists), `lib/db/picks.ts`,
  `lib/messages/extraRoundMessages.ts`, `components/draft/correctionProblems.ts`,
  `testing/extraRound.harness.ts`, `prisma/migrations/20261231220000_add_extra_rounds/`
- `extra-round-opening` — `lib/draft/roundOpening.ts` (rules), `lib/db/extraRounds.ts` (writes
  `extra_rounds`), `app/changeExtraRound.ts`, `components/draft/ExtraRoundSection.tsx`
- (shared) — `components/draft/ConfirmDialog.tsx`, `components/draft/useConfirmedAction.ts`,
  `components/draft/PlayerIdentity.tsx`, `components/draft/BackLink.tsx`,
  `components/draft/draft.module.css`, `components/draft/useFocusRequest.ts`,
  `components/draft/useKeptFocus.ts`,
  `app/requestValues.ts` (checks of a request's fields)
- (shared by both kinds of death) — `components/draft/DeathDialog.tsx`,
  `components/draft/DeathDateField.tsx`, `components/draft/useRecordDialog.ts`,
  `components/draft/useConfirmedUndo.ts`, `components/draft/UndoButton.tsx`,
  `components/draft/RecordSaid.tsx`, `components/draft/OverSeason.tsx` (both on the page)

## Entry points
- `app/layout.tsx` — loads the fonts and publishes the tokens as CSS variables
- `app/page.tsx` — sign-in page, and the landing page of signed-in friends
- `app/authActions.ts` — server actions of sign-in and sign-out
- `app/draftActions.ts` — server actions that start a draft (`app/startDraft.ts`), undo one
  (`app/undoDraft.ts`), save a pick (`app/pickDraft.ts`) and correct one (`app/correctPick.ts`)
- `app/readDraftState.ts` — the draft as `/` shows it, and one year's board for a friend
- `app/readFriend.ts`, `app/unavailableView.tsx` — the access check and the no-database view of
  the pages
- `app/icon.svg` — browser-tab icon, linked by Next.js on every page
- `app/seasons/[year]/draft/page.tsx` — a year's draft turn by turn, where the friend on turn
  picks; it follows the draft by itself
- `app/seasons/[year]/page.tsx` — a year's scoreboard, four lists and captains
  (`app/readCaptainView.ts`): the friend chooses one and sees everyone's names
- `app/captainActions.ts` — server action that saves a captain (`app/chooseCaptain.ts`)
- `app/deathActions.ts` — server actions that record a death and undo the record
  (`app/changeDeath.ts`)
- `app/unlistedDeathActions.ts` — server actions that record the death of someone in no list and
  undo the record (`app/changeUnlistedDeath.ts`)
- `app/extraRoundActions.ts` — server actions that open an extra round and cancel one
- `app/names/page.tsx` — the registered names, the field that adds them and the search that removes
  (`app/readNames.ts`)
- `app/nameActions.ts` — server actions that register names and remove one
- `app/api/seasons/[year]/route.ts` — a year's draft as its page shows it, asked every 2 seconds
- `app/api/home/route.ts` — the draft as `/` shows it, asked every 2 seconds
- `app/api/names/route.ts` — the registered names, asked as the list of a pick opens
- `app/api/auth/callback/google/route.ts` — Google's redirect back; the only auth URL served
- `app/api/health/route.ts` — health check

Commands, hooks and CI: `package.json` scripts, `.husky/`, `.github/workflows/`.

## External boundaries
- `lib/db/` — Postgres on Neon, through Prisma
- `lib/auth/` — Google sign-in, through Better Auth; `getSignedInFriend` is the access check
