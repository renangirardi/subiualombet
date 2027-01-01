# Setup guide

How to put subiualombet online for the first time. You need a browser, a terminal and about an
hour. Do the steps in order.

Official pages were read on 2026-12-23, but no account or dashboard was opened. Button and menu
names change often. A line starting with **Not checked:** is something no official page confirmed.

Never write a password, a connection string, a secret or a friend's email address into a file that
git tracks, an issue or a chat. The repository is public.

## Before you start

- Node.js 26 and git installed (`node -v` prints `v26...`).
- In the project folder: `npm install`, then `npm test`.
- A GitHub account and a Google account.
- Optional: Docker, running. The database tests start a disposable Postgres with it. Without it they
  are skipped on your computer, with a warning, and run only in CI. They never use Neon.

## 1. GitHub

The repository is public, so **the email in every commit is public too**. Before the first commit:

1. On GitHub, open **Settings** > **Emails**, turn on **Keep my email addresses private** and copy
   the `...@users.noreply.github.com` address shown there.
2. In the project folder: `git config user.email "<that address>"`.

Then:

3. Create a new **public** repository on GitHub, empty (no README, no `.gitignore`, no license).
4. In the project folder:

   ```bash
   git add -A
   git commit -m "chore: scaffold the project"
   git remote add origin https://github.com/<your-user>/subiualombet.git
   git push -u origin main
   ```

5. Open the **Actions** tab and wait for the `CI` run to pass.

### Protect `main`

Open the repository's **Settings** > **Branches** > **Add classic branch protection rule**:

- **Branch name pattern**: `main`.
- Turn on **Require a pull request before merging**. Leave required approvals off: you cannot
  approve your own pull request.
- Turn on **Require status checks to pass before merging** and add `lint`, `format`, `types`,
  `test`, `audit`, `secrets` and `build`. They appear in the search box after step 5.
  Do not add `branch-name`, `commit-messages` or `lighthouse`: they are skipped on some runs.
- Turn on **Do not allow bypassing the above settings**.

From now on every change goes through a branch named like `feat/short-description`.

## 2. Accessibility check before connecting Vercel

Connecting Vercel publishes `main` at once, so audit it first (Chrome must be installed):

```bash
npm run build
npx --yes @lhci/cli@0.18.0 autorun --collect.url=http://localhost:3000/ \
  --collect.startServerCommand="npm start" --collect.startServerReadyPattern="Ready"
```

It must end without an assertion failure (accessibility score of 0.9 or more). The scaffold's page
scored 1.0 on 2026-12-23. Delete the `lighthouse-report/` and `.lighthouseci/` folders after.

## 3. Vercel: import the project

Vercel is the host that builds and serves the app. The free plan is **Hobby**, for personal,
non-commercial use.

1. Sign up at <https://vercel.com/signup> with **Continue with GitHub**, and choose Hobby.
2. Choose **Add New** > **Project**, give Vercel access to the `subiualombet` repository, and
   click **Import**.

   This guide makes the repository public. If yours is private, Hobby deploys only commits whose
   author owns the team (<https://vercel.com/docs/git>), so the Git email of your commits must
   belong to your Vercel account.

3. Keep the detected settings (framework **Next.js**) and click **Deploy**.

**The first build fails.** That is expected: there is no database yet.

Note the project's address, such as `https://subiualombet.vercel.app`, on the project's
**Settings** > **Domains**. It is called `<production address>` below. It may differ if the name
was taken.

In **Settings** > **Build and Deployment**, check that **Node.js Version** is 26.x.

## 4. Neon: the database

Neon is the Postgres database. You add it from inside Vercel.

### Create it

1. Open <https://vercel.com/marketplace/neon> and click **Install**.
2. Choose **Create New Neon Account** and your team.
3. In the configuration screen:
   - **Region**: São Paulo (`aws-sa-east-1`) if offered, otherwise US East (`aws-us-east-1`).
   - **Auth**: turn it **off**. It is on by default, and this app has its own sign-in.
   - **Realtime**: leave it off.
   - **Plan**: the free one.
4. When asked to connect a project (or later, in **Storage** > your database >
   **Connect to Project**), choose `subiualombet` and:
   - **Environments**: Production and Preview.
   - **Create database branch for deployment**: tick **Preview** only.
   - **Sensitive**: leave it on.

This puts `DATABASE_URL` and `DATABASE_URL_UNPOOLED` into the Vercel project. You type neither.

**Not checked:** whether the free plan offers São Paulo inside Vercel. Neon lists the region.

### Put the app in the same region

In the Vercel project: **Settings** > **Functions** > **Function Regions**. Choose `gru1`
(São Paulo) if the database is in São Paulo, otherwise `iad1` (Washington, D.C.). One region only.

### Create the `dev` branch

A Neon "branch" is a separate copy of the database. Your computer uses `dev`, never production.

1. In Vercel, **Storage** > your database > **Open in Neon**.
2. Open **Branches**, create a branch named `dev` from the default branch.
3. Open **Connect** for `dev` and copy two connection strings: with **Connection pooling** on, and
   with it off.
4. In the project folder, copy `.env.example` to `.env.local` and fill in:
   - `DATABASE_URL`: the pooled string (its host contains `-pooler`).
   - `DATABASE_URL_UNPOOLED`: the other one.
5. Run `npx prisma migrate deploy`, then `npm run dev`, and open
   <http://localhost:3000/api/health>. It must answer `{"status":"ok","db":"ok"}`.

### Delete old preview branches

Each pull request's preview gets its own Neon branch. Neon removes it only when Vercel removes the
preview deployment, which by default is **six months** later. The free plan allows 10 branches per
project, and production and `dev` use two.

After closing pull requests, open **Branches** in Neon and delete the `preview/...` branches that
are no longer needed.

## 5. Google Cloud: sign-in

The app reads these values only from the sign-in feature on. You can create them now.

1. Open <https://console.cloud.google.com/>, create a project named `subiualombet`. Do not turn on
   billing.
2. Open **Google Auth Platform** and click **Get started**:
   - **App name**: `subiualombet`.
   - **User support email**: yours.
   - **Audience**: **External**. (Not "Personal": that would let in only your own account, and it
     cannot be changed later.)
   - **Contact information**: yours.
3. Open **Clients** > **Create client**, type **Web application**:
   - **Name**: `production`.
   - **Authorized JavaScript origins**: `<production address>`.
   - **Authorized redirect URIs**: `<production address>/api/auth/callback/google`.
4. Copy the client ID and the **client secret now**: the secret is shown only once.
5. Create a second client named `local`, with origin `http://localhost:3000` and redirect URI
   `http://localhost:3000/api/auth/callback/google`.
6. Put the `local` values in `.env.local`, as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

The addresses must match exactly. A change can take from 5 minutes to a few hours to apply.

The app asks only for name, email and photo. With only these, Google's test-user list and its
seven-day expiry do not apply. Google deletes a client unused for six months (it emails 30 days
before), so check the clients page before the next year's draft.

**Not checked:** that all of this is free. No page read states a price; it is expected to be. If
Google asks for a payment method, stop: the sign-in decision (ADR 0002) has to be reviewed.

## 6. Vercel: variables, staged releases, redeploy

### Variables

In the project: **Settings** > **Environment Variables**. Mark each as sensitive, and tick only
the environment shown.

| Name | Production | Preview |
| --- | --- | --- |
| `ALLOWED_EMAILS` | The four Google addresses, separated by commas | Do not add |
| `BETTER_AUTH_SECRET` | A new random value | A **different** random value |
| `BETTER_AUTH_URL` | `<production address>` | Do not add |
| `GOOGLE_CLIENT_ID` | From the `production` client | Do not add |
| `GOOGLE_CLIENT_SECRET` | From the `production` client | Do not add |

Generate each secret with this command, running it again for each one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

In `.env.local`, also set a third secret, `BETTER_AUTH_URL=http://localhost:3000`, and
`ALLOWED_EMAILS` with made-up friends (see "Play the four friends on your computer"):

```bash
ALLOWED_EMAILS=ana@example.com,bia@example.com,caio@example.com,duda@example.com
```

The order of the list sets each friend's color, so reordering it changes their colors.

Never add a `NODE_ENV` variable on Vercel. Only `npm run dev` may run the app as `development`.

### Stop merges from going live by themselves

**Settings** > **Environments** > **Production** > **Branch Tracking**: turn off
**Auto-assign Custom Production Domains**. A merge to `main` then builds a "staged" deployment, and
it goes live only when you promote it (`/quest-ship` does this).

Checked on 2026-12-26: Hobby allows this and promoting. Production did not change on merge, only
on promotion. If the option is ever unavailable, every merge goes live: tell the agent before the
next `/quest-ship`.

### Redeploy

**Deployments** > the failed deployment > **...** > **Redeploy**. It now passes.

With automatic assignment off, open that deployment's menu and choose **Promote to Production**.
Open `<production address>/api/health`: it must answer `ok`.

### Let the accessibility workflow reach previews

Previews ask for a Vercel login, so the workflow needs a bypass secret:

1. Vercel project: **Settings** > **Deployment Protection** > **Protection Bypass for
   Automation**, add a secret and copy it.
2. GitHub repository: **Settings** > **Secrets and variables** > **Actions** >
   **New repository secret**, name `VERCEL_AUTOMATION_BYPASS_SECRET`.

On your first pull request after this, open the **Actions** tab: `Accessibility` must run and pass,
not show as skipped.

## 7. UptimeRobot: the uptime monitor

It warns you by email when the app or the database is down.

1. Create a free account at <https://uptimerobot.com/>.
2. Add a monitor: type **HTTP(s)**, address `<production address>/api/health`, interval
   **5 minutes**, alert to your email.
3. Confirm the cache works. Run this twice:

   ```bash
   curl -sD - -o /dev/null <production address>/api/health
   ```

   The second answer must show `x-vercel-cache: HIT`. This matters: without the cache, the checks
   would keep the database awake and use up its free monthly hours. If it never shows `HIT`, pause
   the monitor and report it.

**Not checked:** the exact labels in UptimeRobot's dashboard. A day after creating the monitor,
also look at Neon's usage page: the monitor should account for a small part of the free hours.

## Play the four friends on your computer

With `npm run dev`, and only then, the sign-in page also has a button for each address in your
local `ALLOWED_EMAILS` that ends in `@example.com`. Choosing one signs you in as that friend, with
no password and no Google. Previews and production never offer it.

It needs `ALLOWED_EMAILS`, with exactly four different addresses as above, and the database: apply
pending migrations with `npx prisma migrate deploy`. The Google and Better Auth variables may be
missing.

One browser holds one friend at a time. To have all four at once, open <http://localhost:3000> in
four separate browser profiles (in Chrome, the profile picture > **Add new profile**); tabs and
windows of one profile share the friend. You can also choose **Sair** and then another friend.

The friends' records go to the database in your `DATABASE_URL`, the Neon `dev` branch, and stay
there. Check that it is not the production one.

`npm run dev` can be reached from other devices on your network, and anyone there can enter as a
made-up friend. **Do not expose it through a public tunnel** or on a network you do not trust.

### Repeat a test draft

A year has one draft at a time. To try the draw again, press **Desfazer o sorteio de** and the year
below the order on <http://localhost:3000>, then **Sim, desfazer**. Sign in as all four made-up
friends once, if you have not yet: a new draw needs their records.

The button is there only until the first pick. A draft with picks, or one that `/` does not show,
such as one of an earlier year, is deleted from the `dev` database by hand, with the steps below.

**Not checked:** the names of Neon's buttons and menus below. Neon's pages could not be opened.

1. Open the database in Neon (**Storage** > your database > **Open in Neon**) and open the **SQL
   Editor**.
2. Select the **`dev`** branch in the editor, and check that it is selected.
3. List the seasons, each with the address of who started it:

   ```sql
   SELECT s.year, s.created_at, u.email
   FROM seasons s
   JOIN users u ON u.id = s.started_by_user_id
   ORDER BY s.year;
   ```

   **Stop unless the address of the year you want to draw again ends in `@example.com`.** Any other
   address is a real account: you may be on the production branch.

4. Empty that year's captains, here 2027, if it has any. A captain keeps its pick from being
   deleted:

   ```sql
   UPDATE season_players
   SET captain_pick_id = NULL
   WHERE season_id IN (
     SELECT id FROM seasons
     WHERE year = 2027
       AND started_by_user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')
   );
   ```

5. Delete that year's picks, if it has any. They keep the season from being deleted. Deaths
   recorded on them go with them:

   ```sql
   DELETE FROM picks
   WHERE season_id IN (
     SELECT id FROM seasons
     WHERE year = 2027
       AND started_by_user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')
   );
   ```

6. Delete that year's season. Its four players go with it, and so do the deaths recorded that
   year of people in no list:

   ```sql
   DELETE FROM seasons
   WHERE year = 2027
     AND started_by_user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
   ```

   All three statements touch only a season that a made-up friend started. If the last one reports
   no row deleted, check the branch and the year. A season you started in `dev` with a real Google
   account is spared, with its picks and captains: these steps cannot delete it.

7. Reload <http://localhost:3000>.

**A deleted real draft cannot be drawn again in the same order.** Never remove the address
condition, and check the branch before running anything.

**Try an extra round.** A round can be opened only in the month after one without points, so try it
by changing your computer's date: on your computer, with the `dev` database and made-up friends
only. It works when the draft is completed from January to October.

1. Complete a test draft of this year (20 picks).
2. Set the computer's date to the first day of the month after next: in January, 1 March. The whole
   month in between then has no points.
3. Restart `npm run dev`, sign in again and open the year's page,
   <http://localhost:3000/seasons/2027> for 2027. Press **Abrir a rodada 6**.
4. Put the date back at the end.

**Not checked:** that the connection to Neon accepts a changed date. Its certificate may be refused.
No statement is run, in any database. To delete this draft afterwards, use steps 4 to 6 above, which
take the round with it.

**Never run a statement by hand in production.**

## Check sign-in with real Google

The automated tests use a fake Google, so check the real one by hand, with one Google account that
is in `ALLOWED_EMAILS` and one that is not:

- on your computer, before merging a change to sign-in;
- in production, right after promoting it.

In local development, `.env.local` needs all five sign-in variables, with exactly four different
addresses in `ALLOWED_EMAILS`: put your own Google address in place of one of the four
`@example.com` ones. The other three stay available as made-up friends. Signing in needs the
database tables, so first apply pending migrations to your `dev` branch with
`npx prisma migrate deploy`. Then run `npm run dev` and open <http://localhost:3000>. In production,
open the production address.

1. Choose **Entrar com o Google** and the account that is **not** on the list. The page must say
   that the account is not on the list, and stay signed out.
2. Choose the button again and the listed account. The page must greet you by name, with your
   Google photo beside the greeting (the automated tests never load a real one).
3. Reload. You must still be signed in.
4. Choose **Sair**, then reload. The page must show the sign-in button.
5. Choose the button, then cancel on Google's page (**Cancel**, or the link back to the app). The
   page must say that sign-in was not finished.

A local restart does not sign you out: the session lives in the cookie, for 30 days.

## The names of famous people

The names to choose from are registered on the app's `/names` page, opened from **Nomes de
famosos** on the first page. A new database has none.
A draft accepts only registered names, so the list goes in before it; a missing name can be
registered during one's turn, from the list the draft page opens.

### Paste the initial list

1. Keep the list outside the project folder. **It must not be committed**: the repository is
   public.
2. Sign in to the production app, after the release, and open **Nomes de famosos**.
3. Paste the list, one name per line, without numbers or bullets, and press **Cadastrar**. One
   sending takes up to 1,000 names.
4. Read the message. A name already there is reported and not added again, and a line that was
   not accepted stays in the field.

The same works on your computer, with `npm run dev`, to have the names in the `dev` database too.

### Remove a wrong name

Any friend can remove any name on **Nomes de famosos**:

1. Type part of the name in **Buscar um nome**.
2. Press **Remover** beside it, then **Sim, remover**.

A name is never changed in place: remove it and register the right one. Correcting a pick leaves the
wrong spelling in the list, where it can be picked until it is removed. Picks keep their own copy of
a name, so removing one never changes a draft.

## When something goes wrong

| Symptom | Likely cause |
| --- | --- |
| Build fails with `Connection url is empty` or a connection error | Step 4 not done, or redeploy |
| `redirect_uri_mismatch` on sign-in | Redirect URI in step 5 differs from the address |
| `/api/health` answers 503 | The database is unreachable; check Neon |
| Signed in, but the game could not be loaded | Database unreachable, or migrations not applied |
| A change merged but the site did not change | Expected: promote the deployment |

To go back to an earlier version: Vercel **Deployments** > a previous production deployment >
**...** > **Instant Rollback**.
