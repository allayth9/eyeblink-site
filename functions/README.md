# The server

Cloudflare Pages Functions. There is no build step and there are no packages: the files in this folder are what
runs, with the platform's own tools (fetch, Web Crypto, KV, D1, R2). A file that exports `onRequest…` is a route,
at the address its path spells; everything under `_lib/` is a plain module the routes import.

## Where things are

| Path | What it is |
|---|---|
| `_middleware.js` | Runs on every response: security headers, the page policy (CSP, with a fresh nonce for each page), tab titles written into the pages, `/admin/…` opening the panel, what is not part of the site kept out of it (`dev/`, `functions/`, `guard/`, dot-files), and any request that breaks: a plain 500 for the visitor, and `_lib/errors.js` tells the studio |
| `_lib/errors.js` | A request that broke: counted in D1 (`errors`, one row per error per hour, 30 days), and told on Telegram the first time in each hour, from the live site only, with the route and the error and nothing the request carried |
| `api/` | One file per service (the list is below). The head of each file names its requests |
| `d/`, `quote/`, `agreement/`, `team-agreement/` | A quote or an agreement as its own page: `/d/<token>`, and three addresses that say what the link is |
| `w/` | One work as its own page, `/w/<slug>`, with the preview a shared link shows |
| `go/` | Short links for WhatsApp buttons |
| `_lib/shared.js` | What every route uses: the panel's sign-in, client accounts and sessions, attempt limits, e-mail and Telegram, money and invoices |
| `_lib/db.js` | Every table of the database, and every change made to one since |
| `_lib/twofa.js` | The panel's two-step sign-in: authenticator codes, passkeys, backup codes |
| `_lib/s3.js` | Signed links, for uploads that go straight from the browser to R2 |
| `_lib/sniff.js` | What an uploaded file really is, read from its first bytes |
| `_lib/work/` | The workspace behind `/api/work`, in parts (below) |

Beside the site, in `guard/` (not served, not part of Pages), is **the guard**: a Worker of its own that a timer runs
every 5 minutes. It asks `/api/health`, and tells the studio on Telegram when the site has failed two checks in a row
and when it is back; at 10:00 (Damascus) when the newest weekly backup is more than 8 days old; and each Sunday at
10:00, the week in a few lines. Its state is one KV value (`guard:state`), written only when something changes.
It is also the site's clock: when the site is well it calls `/api/tick`, which runs the jobs that used to wait for a
visit (the morning digest, automatic messages and reports, reminders, recurring tasks, account deletions, the weekly
backup). Setup and deploy: `guard/wrangler.toml`.

## The routes in `api/`

| File | Who it serves | What it does |
|---|---|---|
| `content.js` | everyone, the panel | The site's content: read by every page, replaced by the panel (the version before is kept 30 days) |
| `media/` | everyone, the panel | Preview films, images and logos, served in byte ranges; uploaded by the panel |
| `views.js` | everyone | View counts and likes of the works |
| `reviews.js` | everyone | The reviews clients agreed to publish |
| `track.js` | everyone, the panel | One anonymous page view; the panel reads the totals |
| `support.js` | everyone, the panel | The support chat |
| `health.js` | everyone | Which storage the site can reach, and which commit is running |
| `tick.js` | the guard (anyone may call it) | The site's clock: runs the jobs that keep their own pace (digest, reminders, recurring tasks, deletions, the weekly backup); answers nothing |
| `csp.js` | browsers, the panel | What the page policy blocked, counted per day |
| `account.js` | clients | Accounts: sign-up, sign-in (password or Google), reset, photo, deleting the account |
| `orders.js` | clients, the panel | Requests: a client sends one; the panel follows it as a sale (the CRM) |
| `thread.js` | clients | A request's progress, its conversation, its invoice, the review after delivery |
| `files/` | clients, the panel | Files inside a request's conversation (private) |
| `docs.js` | clients, the panel | Quotes and agreements: kept, opened by link, accepted or signed |
| `access.js` | clients, the panel | Who has a workspace: invitations, requests to join, roles |
| `work.js` | clients, the panel | The workspace (below) |
| `up/` | clients, the panel | Client uploads straight to R2, and the brand library's files |
| `vault/` | clients, the panel | Private storage for review versions and deliveries |
| `team.js` | applicants, team members, the panel | The team: applying, the trial task, the agreement, tasks and fees |
| `auth.js` | the panel | Signing in to the panel (the password, then the second step), its sessions and its security log |
| `users.js`, `private.js`, `backup.js`, `translate.js`, `fx.js`, `notify-test.js` | the panel | Client accounts, private settings, the backup, Arabic to English, the Syrian pound's rate, a test of the notices |
| `whatsapp.js` | Meta | WhatsApp's signed calls: delivery receipts, and a client's STOP |

## Who is asking, and what they sent

Every route settles this first. The functions for it are in `shared.js`:

| Function | Answers |
|---|---|
| `isAdmin(request, env)` | Is this the panel? A session made by `api/auth.js`; once two-step sign-in is on, the password alone opens nothing |
| `currentUser(request, env)` | The signed-in client, or null |
| `bodyOf(request)` | The JSON object that was sent, or null when what came is not one |
| `limited(env, key, max, seconds)` | Has this key (an address, an account) used up its tries? Counted in D1 |

Team members sign in apart from clients, with sessions of their own (`api/team.js`). An answer is `json({ ok, … }, status)`.
Work that may finish after the answer (a notice, an e-mail) goes through `later(ctx, promise)`.

## Storage

| Binding | Kind | Holds |
|---|---|---|
| `EB` | KV | The site's content and its earlier versions, accounts and sessions, requests and their conversations, quotes and agreements, support tickets, settings, uploaded media up to 24 MB |
| `DB` | D1 | The workspace (projects, tasks, deliveries, invoices, notices…) and the site's counters and logs |
| `R2` | R2 | Private files: review versions and deliveries, client uploads, the weekly backups |
| `AI` | Workers AI | Arabic to English for the panel's fields |
| `ASSETS` | Pages | The static pages themselves, for the two places that serve one under another address (`/admin/…`, `/w/<slug>`) |

Secrets and settings live in Cloudflare (Pages → Settings → Variables and Secrets), never in the repository:
`ADMIN_PASSWORD`, `RESEND_API_KEY`, `MAIL_FROM`, `NOTIFY_EMAIL`, `TELEGRAM_TOKEN`, `TELEGRAM_CHAT`, `GOOGLE_CLIENT_ID`,
`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `R2_ACCOUNT_ID`, `R2_BUCKET`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. A channel whose secrets are not set (e-mail, Telegram, WhatsApp) is
skipped, never an error.

## The database (`_lib/db.js`)

All tables are written down in this one file, in two families:

- **The workspace.** `db(env)` returns the database with the workspace's tables in place. `SCHEMA` makes them;
  `MIGRATIONS` lists every change made to them since, in order, and the database remembers how many it has had.
  A new column is one `ALTER TABLE` line **at the end** of `MIGRATIONS`. A line already there is never edited,
  moved or removed.
- **The site's own small tables** (attempt counters, the security log, visits, views…). `table(env, "name")`
  makes the named ones from `TABLES` the first time they are needed, apart from the workspace, so that sign-in
  and the counters never wait on a workspace change.

`dev/test-db.mjs` runs the real `SCHEMA` and every migration on SQLite: a new database, one already up to date,
and one whose change failed half-way.

## The workspace (`/api/work`)

`api/work.js` is only the door: it decides who is asking and hands the request on. The work is in `_lib/work/`,
in parts, each using only the parts before it (no part imports a later one, so there are no circles):

| Part | Holds |
|---|---|
| `core.js` | The fixed lists (statuses, project types), small helpers, rows read back into objects, the activity log |
| `agreement.js` | A client's agreement: a monthly package or a price per unit, extras, what was used, credit paid ahead |
| `billing.js` | Invoices: the printable page, the one inside an e-mail, the work an invoice covers |
| `reports.js` | The month's report for a project, and the client's report on their own rhythm |
| `notify.js` | Telling people: in the workspace, by e-mail, WhatsApp, Web Push and Telegram, and the log of every send |
| `space.js` | A project's delivered versions, discussion and files |
| `jobs.js` | What runs by itself, started by ordinary traffic (there is no timer): recurring tasks, automatic messages, the morning digest, the clients' reports |
| `clients.js` | The studio's client records, and removing a client's or a project's data |
| `client/views.js`, `client/actions.js` | What a client reads, and what a client does |
| `studio/views.js`, `studio/actions.js` | What the studio reads, and what it does: `tasks.js`, `money.js`, `digital.js` (sites and apps, and the installments they are paid in), `messages.js`, `records.js` |

How a request travels:

1. **Reading** (`GET`). With `?admin=…` it goes to `studioGet`, which asks for the panel's session. Otherwise the
   caller must be a signed-in client who has a workspace, and it goes to `clientGet`.
2. **Doing** (`POST { action, … }`). If the action's name is one of the studio's (`isStudioAction`), the panel's
   session is required and `studioPost` runs it. Any other name is the client's: a signed-in client with a
   workspace, and `clientPost` runs it. The studio's names are asked first, so a client action never takes one.
   (Telegram's own calls, `?tg=hook`, carry Telegram's secret and go to `tgHook`.)
3. **One function per action.** Each file ends with a table that gives every action the name the page sends.
   The function receives one object: `{ ctx, d, env, request, D, at }` and who is acting (`studio`, or `u` and
   `who`). An action on one task is wrapped in `onTask`, which finds the task first (for a client: among their
   own only) and answers 404 when there is none.

To add:

| What | Where |
|---|---|
| An action of the studio | Its function in the file it belongs to under `studio/`, and its name in that file's table |
| An action of a client | Its function in `client/actions.js`, and its name in `ACTIONS` |
| Something to read | A branch in `studio/views.js` or `client/views.js` |
| A column | One line at the end of `MIGRATIONS` |
| A table for the site | A line in `TABLES`, then `table(env, "name")` where it is used |
| A route | A file in `api/`, starting with who may call it |

## Checks

Run from `dev/` (the first time: `npm install`, then `npx playwright install chromium`). None of them touches the live site.

| Command | What it proves |
|---|---|
| `npm test` | The privacy and security rules, one file per subject (`test-*.mjs`), with no packages |
| `npm run names` | Every module in `functions/` and `guard/`: no name used without a definition or an import, no import of what is not exported, no circle of imports, and nothing declared, imported or exported that nobody uses |
| `npm run e2e` | The site on a local, empty copy (wrangler), driven by Playwright: every page on a phone and a desktop, the security headers, the panel's two-step sign-in, a request from the client to the panel, and the whole workspace through `/api/work` |

GitHub runs all three on every push. A second checkout on the same machine runs the e2e on a port of its own:
`E2E_PORT=8791 npm run e2e`.

When code moves and nothing should change, the workspace story can prove it: with `WORK_RECORD=<file>` it writes
down every answer of `/api/work`, in order. Record once on the old code and once on the new (on the same day,
UTC), then compare:

```
WORK_RECORD=before.json npx playwright test client-workspace --project=desktop
WORK_RECORD=after.json  npx playwright test client-workspace --project=desktop
node e2e/recording.mjs before.json > before.txt
node e2e/recording.mjs after.json  > after.txt
diff before.txt after.txt
```

`recording.mjs` replaces what differs between two runs by design (moments, random ids) with numbered marks, so
that an empty `diff` means the same answers.
