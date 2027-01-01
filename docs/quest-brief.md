# Quest Brief: subiualombet

## Title
subiualombet: a yearly celebrity death pool, drafted live by four friends.

The name joins a family expression for "someone died" ("subiu a lomba") with "bet".

## Type
web-app

Multi-user: each of the four friends has their own access.

## Problem / motivation
Four friends play a yearly game in which each one names five famous people they think will die
that year. Today the lists live in a WhatsApp group description, which works but makes the draft
dull. The app should make the draft more fun and give the game a more professional, playful look.

## Scope
A private web app where the four friends run the yearly draft together, each from their own phone
or computer, while they talk on Discord.

The first version (v1) covers:
- Personal access for each friend through their Google account.
- A turn-based draft in a randomly generated order, one name per turn, until everyone has five.
  It is a snake draft: the order reverses each round (1-2-3-4, then 4-3-2-1, and so on).
- A confirmation screen before each pick is saved. Afterwards its author may correct the spelling,
  but not switch to another person.
- One captain per friend, chosen among their own first five names after the initial five rounds.
  The choice asks for confirmation, because it cannot be changed.
  (Amended at the `/quest-forge extra-round` Checkpoint, Herald, 2026-12-31. It said: "chosen among
  their own five names after the draft ends".)
- The resulting lists, visible to all four friends.
- A rich visual style with color, icons and, where possible, illustrations.

Names are chosen from a list the friends fill by hand. The app is hosted on Vercel, on free plans.

**Interface language**: all interface text is in Brazilian Portuguese; code, comments and
documentation stay in English. This is an exception to the Code Style Guild's "Language" rule,
approved by the developer on 2026-12-23. It covers only text the app shows to its users.

Game rules that later versions build on:
- A correct pick is worth 1 point; a correct captain is worth 2 points.
- Any of the friends can confirm a death. The date they enter is the one that counts, and the
  field may come pre-filled with the current date.
- There is no tie-break: friends tied for first place all win.
- Extra rounds: after a whole calendar month without points, the friends may open a new round, in
  which each adds one name. The snake order goes on from the initial draw.
  (Added at the `/quest-forge extra-round` Checkpoint, Herald, 2026-12-31. The Scope said only:
  "one name per turn, until everyone has five", which now describes the initial draft.)

## Out of scope
Never part of this app, by the developer's choice:
- Real money in any form: stakes, payments or prizes.
- Access by the general public.
- Picks of people who are not famous.

Left for after v1:
- Recording deaths, including deaths of people who were not on the initial lists.
- Scoreboard and history of past years.
- Notifications.
- Sharing the scoreboard on WhatsApp as an image.

Not planned:
- Integration with any celebrity database or automatic death check; both stay manual.
- A pick deadline enforced by the app; the friends agree on it over WhatsApp.
- Voice or text chat; the friends use Discord.

## Acceptance criteria
1. Each of the four friends can sign in with their own Google account, and nobody else can see
   any draft or list, signed in or not.
2. Starting a draft produces a random order containing each of the four friends exactly once,
   and all four see the same order.
3. Odd rounds follow the generated order and even rounds follow it in reverse, extra rounds
   included: round 6 is reversed, round 7 is not.
   (Amended at the `/quest-forge extra-round` Checkpoint, Herald, 2026-12-31. It said: "Rounds 1, 3
   and 5 follow the generated order; rounds 2 and 4 follow it in reverse.")
4. Only the friend whose turn it is can pick, and each turn adds exactly one name.
5. Before a pick is saved, a confirmation screen shows the chosen name. Going back from it saves
   nothing and keeps the turn.
6. A name already picked in the draft, by anyone, is refused with a message saying so.
7. After a pick is saved, its author, and nobody else, can correct the spelling. A correction
   that matches another pick is refused with a message saying so.
8. The initial draft ends on its own when all four friends have five names each. After that, a list
   grows only by extra rounds, by one name in each.
   (Amended at the `/quest-forge extra-round` Checkpoint, Herald, 2026-12-31. It said: "The draft
   ends on its own when all four friends have five names each; no list can exceed five.")
9. Choosing a captain is possible only after the initial draft ends. Each friend chooses exactly
   one, from their own first five names.
   (Amended at the `/quest-forge extra-round` Checkpoint, Herald, 2026-12-31. It said: "Choosing a
   captain is possible only after the draft ends. Each friend chooses exactly one, from their own
   five names.")
10. The captain is saved only after a confirmation step that says the choice is final. Once
    saved, it cannot be changed.
11. Every friend can see all four lists, with each captain marked once they have chosen their own.
12. With all four friends connected during the draft, a pick made by one appears on the other
    three screens within 5 seconds, without a manual reload.
13. The whole flow, from sign-in to captain choice, can be completed on a 360 px wide phone screen
    and on a desktop browser, with no horizontal scrolling.
14. The draft and list screens use a shared color palette and icon set, and at least one
    illustration appears in the app.
15. All text the app itself shows, including error messages, is in Brazilian Portuguese. Names
    typed by the friends and Google's own sign-in pages are not covered.
16. The app is reachable at a public Vercel address, and every service it uses is on a free plan.

## Open questions / assumptions
For the developer to decide or confirm:
1. **Stack.** The developer had none in mind and accepts a suggestion. Suggested: Next.js on
   Vercel, matching the lock file (`web-app`, `nextjs-vercel`). To confirm at the Checkpoint.
2. **Who starts the draft.** Assumption: any of the four can start it, once all four have
   signed in.
3. **A friend who drops out or is absent mid-draft.** Assumption: the draft waits for them, with
   no turn timer and no skipping.
4. **Limits of a spelling correction.** The app cannot tell whether a corrected name is still the
   same person. Assumption: the friends check that themselves, and corrections have no deadline.
5. **Detecting the same person.** Names are typed by hand. Assumption: the check ignores case,
   accents and extra spaces; nicknames and spelling variants are settled by the friends.
6. **What counts as famous.** Assumption: the friends judge it; the app does not check.
7. **Who gets in.** Assumption: a fixed list of the four Google addresses, kept in the app's
   configuration. The addresses are still to be provided and must not be committed.
8. **Meaning of "public" lists.** Assumption: visible to the four friends only, since the app
   must not be open to the public.
9. **Other groups of friends.** Offered as a possible non-goal and not addressed in the answer.
   Assumption: a single group of four.
10. **Live updates.** The developer wants them "if possible". They are treated as required here;
    the 5-second limit is Herald's figure.
11. **Target date.** The developer is not sure v1 will be ready for the 2027 game. Assumption: no
    fixed deadline, and the 2027 lists may stay on WhatsApp.

For later features:
12. **Deaths outside the lists.** Assumption: recorded for the fun of it, worth no points.
13. **Which deaths score.** Assumption: those dated within the calendar year of the game.

Flagged for the Architect:
14. **Free-plan fit.** Live updates and stored data must both work within free plans on Vercel and
    any added service. Not verified here.
15. **Google sign-in cost.** Wanted only if free. Expected to be, but to be confirmed in design.
16. **Platform setup guide.** Nothing is set up on Vercel yet, and the developer asked for
    guidance on what to do on both Vercel and GitHub. The Quest owes them step-by-step
    instructions, including the Google sign-in setup.

No dependency on another unbuilt application or service was reported.
