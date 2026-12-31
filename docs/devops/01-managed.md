# DevOps Stage 1 — Managed hosting (Vercel + Neon)

**Roadmap phase:** 0 · **Standalone:** yes, needs only the repo and a GitHub account

## Goal

Get Payably live on a public URL with continuous integration and preview deployments, while
spending as little time on infrastructure as possible.

## What you'll learn

- CI pipelines with GitHub Actions
- Preview vs production environments
- Environment variables and secrets management
- Running database migrations as part of a release

## Architecture

```
GitHub ── PR ──▶ GitHub Actions (lint, typecheck, test, build, E2E)
   │
   └── merge ──▶ Vercel (Next.js) ──▶ Neon Postgres (production + shared dev branch)
                     │
                     └── Vercel Cron ──▶ /api/cron/* (later: enqueue pg-boss jobs)
```

## Steps

1. [x] Create a Neon project with `production` and `dev` branches
2. [x] Add `DATABASE_URL` and the other secrets to `.env.example` (no real values) and to a typed env module
3. [x] Import the GitHub repo into Vercel; set the framework preset and Bun as the install command
4. [x] Add production and preview environment variables in Vercel
5. [x] Enable the Neon ↔ Vercel integration for production; previews share the `dev` branch
6. [x] Write `.github/workflows/ci.yml`:
   - `oven-sh/setup-bun` → `bun install --frozen-lockfile`
   - `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build`
   - Playwright job against the build
7. [x] Run Drizzle migrations in a release step before the new build goes live (not at runtime)
8. [x] Protect `main`: require CI to pass and use PRs only
9. [x] Add a custom domain (see [Production domain](#production-domain))
10. [x] Connect Sentry (Phase 1) and add source map upload to the build

### Neon

1. Sign up at [neon.tech](https://neon.tech) (GitHub login is fine) and create a project named
   `invoicely` in AWS `eu-central-1` (Frankfurt), Postgres 18.
2. The project starts with a `main` branch. Rename it to `production` (**Branches → ⋯ → Rename**;
   connection strings don't change) and create a `dev` branch from it (**Branches → New branch**).
   Keep exactly these two: `production` for production, `dev` for local development and every
   preview deployment.
3. Copy the `dev` connection strings (**Connect**, pooled and direct) into `.env.local` as
   `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.

#### Restore

Neon has no separate backups: it keeps the change history of every branch for the project's
history window, and restores by creating a new branch from any moment inside it. Production is
never touched.

| Plan   | History window |
| ------ | -------------- |
| Free   | up to 6 hours  |
| Launch | up to 7 days   |
| Scale  | up to 30 days  |

The project is on **Free**, with the full 6 hours (`history_retention_seconds: 21600`). That only
covers a mistake noticed the same day. Before real customers depend on Payably, move to Launch
and set the window to 7 days, or add nightly `pg_dump` backups to storage outside Neon.

To restore, with the Neon CLI (`bunx neonctl auth` once):

```bash
# --parent takes only a time (RFC 3339) and branches from the default branch, production.
bunx neonctl branches create --name restore-YYYY-MM-DD --parent 2026-12-21T22:46:58Z
bunx neonctl connection-string restore-YYYY-MM-DD
```

Check the data on the new branch. Then either copy the missing rows back, or point Vercel's
production `DATABASE_URL` and `DATABASE_URL_UNPOOLED` at the restored branch and redeploy. Delete
the restore branch when you are done.

**Tested 2026-12-22:** production restored to one hour earlier in 2 seconds. Row counts of all 17
tables, including the 15 applied migrations, matched production. The restore branch was deleted.

### Vercel

1. Install the [Vercel GitHub app](https://github.com/apps/vercel) on the `payably` repo.
2. Link the repo to a Vercel project, either in the dashboard (**Add New → Project → Import**) or
   from the CLI:

   ```bash
   vercel link --yes
   vercel git connect
   ```

   Vercel detects Next.js and `bun.lock` and runs `bun install` on its own. `vercel.json` pins
   functions to `fra1` (Frankfurt) so they run next to the database; keep the two regions together
   or every query pays a cross-region round trip. It also runs the migrations before each build and
   schedules the [payment reminders](#payment-reminders).

3. Environment variables: production needs `OPERATOR_ADDRESS` (see below). Leave
   `NEXT_PUBLIC_APP_URL` unset on Vercel. It falls back to the deployment URL (preview) or
   `VERCEL_PROJECT_PRODUCTION_URL` (production), which Vercel sets to the shortest custom production
   domain, so adding a domain needs no env change.

### Production domain

Production runs on `payably.jaivalsaija.dev`, a subdomain of a domain that lives in Vercel DNS.
`payably.vercel.app` and `invoicely-roan.vercel.app` redirect to it with a 308, so links sent from
the old URLs keep working.

The zone has a wildcard `*` ALIAS to Vercel. Any record under `payably` (Resend's DKIM, SPF) stops
the wildcard from matching `payably.jaivalsaija.dev` itself, so the subdomain has its own
`CNAME payably → cname.vercel-dns-016.com`. Vercel warns ("Wildcard Domain Override") on each
such record; with the CNAME in place, confirm.

### Operator address (legal pages)

The Impressum, privacy policy and terms print the operator's postal address from `OPERATOR_ADDRESS`
(street, number, postcode, city). It is not in the code because the repo is public. Production
builds fail without it. Vercel gives a changed value only to new deployments, so redeploy after a
change:

```bash
vercel env add OPERATOR_ADDRESS production
```

### Neon ↔ Vercel integration

Use the **Neon-managed** integration so the database and its billing live in Neon. Later DevOps
stages move the app off Vercel and the database has to outlive it. (The Vercel-managed integration
bills through Vercel instead; the two cannot coexist on one project.)

1. In Vercel: **Integrations → Browse Marketplace → Neon → Link existing Neon account**, and select
   the `invoicely` Neon project and the `payably` Vercel project.
2. Point **Production** at the Neon `production` branch.
3. Turn **off** branching for preview deployments, so the integration stops creating a
   `preview/<git-branch>` database per preview.
4. In Vercel, add `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for the **Preview** environment (all
   branches) using the `dev` branch's pooled and direct connection strings.

Previews and local development share `dev`, and each preview build runs pending migrations on it.
If an abandoned PR leaves a migration behind, empty `dev` and build it again. In Neon's SQL editor,
**select the `dev` branch first**, then run:

```sql
drop schema public cascade;
drop schema if exists drizzle cascade;
create schema public;
```

Then run `bun run db:migrate` and `bun run db:seed` with the `dev` connection strings. Don't use
**Reset from parent**: it copies production, with its users and their clients, to every preview.

### Auth secrets and Google sign-in

1. Generate a `BETTER_AUTH_SECRET` per environment (`openssl rand -base64 32`) and add it to
   Vercel **Production** and **Preview**, and to `.env.local`.
2. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an OAuth
   client (**Web application**) with these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<production domain>/api/auth/callback/google`
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Vercel (Production and Preview) and to
   `.env.local`.
4. Add one `OAUTH_PROXY_SECRET` to Vercel, the **same value** in Production and Preview.

Google only accepts exact redirect URIs, and every preview has a new URL. On Vercel, Better Auth's
OAuth proxy plugin sends a preview's Google sign-in through the production callback. Production
encrypts the Google profile with `OAUTH_PROXY_SECRET` and redirects back to the preview, which
creates the user and session in its own (`dev`) database. Production writes nothing. Each deployment
trusts only its own addresses, so open a preview at its deployment or branch URL. Local
development uses its own redirect URI and skips the proxy.

### Logo storage (Vercel Blob)

Business logos live in a public Vercel Blob store in `fra1`, next to the functions:

```sh
vercel blob create-store invoicely-logos --access public --region fra1 \
  -e production -e preview -e development --yes
```

Connecting the store adds `BLOB_READ_WRITE_TOKEN` to every environment. It also pulls the
development variables into `.env.local` and appends `.env*` to `.gitignore`. Revert that line,
because it would ignore `.env.example`. All environments share the store, and files are keyed by
organization ID (`logos/<organization id>/logo-<random>.png`). Without the token (CI, Docker
builds), logo upload is turned off and the rest of the profile still works.

### Email (Resend)

Email verification and password reset send through [Resend](https://resend.com). Until
`RESEND_API_KEY` is set, both are off. Sign-up works without verification and the "Forgot password?"
link is hidden, so an environment never ends up with accounts nobody can verify.

1. Create a Resend account and verify a sending domain you own (**Domains → Add domain**, then add
   the DNS records it shows). `onboarding@resend.dev` only delivers to your own address, and
   `*.vercel.app` can't be verified. Production uses `payably.jaivalsaija.dev` in the Ireland
   (`eu-west-1`) sending region; see [Production domain](#production-domain) for its DNS records.
   Resend's DMARC record goes on the root `jaivalsaija.dev` and covers all its mail: add it only with
   `p=none`, and only if the root has no `_dmarc` record yet.
2. Create an API key with **Sending access** for that domain and add `RESEND_API_KEY` and
   `EMAIL_FROM` (`Payably <invoices@payably.jaivalsaija.dev>`) to Vercel **Production** and
   **Preview**. Add them to `.env.local` if you want real emails locally.
3. Redeploy. From then on, new users choose their password from the emailed link, which also confirms
   the address. Existing unverified email/password users get that link the next time they sign in, and
   set a new password once.

E2E tests never call Resend. Playwright starts the server with `EMAIL_OUTBOX_DIR=.email-outbox`, which
writes each email to a JSON file that the tests read.

### Payment reminders

A [Vercel schedule](https://vercel.com/docs/schedules) in `vercel.json` calls
`/api/cron/reminders` each day at 09:00 in Berlin. On the Hobby plan the run can start up to 15
minutes later. Vercel does not retry a failed run; the next one still sends reminders that are up to
two days late.

1. Add `CRON_SECRET` (at least 16 random characters) to Vercel **Production** only, and redeploy.
   Vercel sends it with each run, and without it the job answers 401 and sends nothing:

   ```bash
   openssl rand -hex 32 # copy the output, then paste it at the prompt
   vercel env add CRON_SECRET production
   ```

2. Check the runs under **Schedules** in the Vercel project. To stop reminders for everyone at once:
   `vercel schedules disable payment-reminders`.

Previews send no reminders: their schedules start inactive, and they have no `CRON_SECRET`.

### Sentry

1. In [Sentry](https://jaival.sentry.io) (EU region), the `invoicely` project (platform Next.js)
   receives errors and traces from the browser and the Node.js server. What must not reach it is
   listed in `src/lib/sentry-privacy.ts`.
2. Copy its DSN (**Project Settings → Client Keys**) into `NEXT_PUBLIC_SENTRY_DSN`, in Vercel
   **Production** and **Preview** and in `.env.local`. The DSN is public by design. Without it,
   Sentry is off, which keeps CI and E2E runs out of the project.
3. Create an organization token (**Settings → Auth Tokens**) and add it to Vercel **Production**
   and **Preview** as `SENTRY_AUTH_TOKEN`. `next build` uses it to upload source maps, so
   production stack traces point at the original TypeScript. Without it, upload is skipped.

Events are tagged with the release (commit SHA) and an environment from Vercel's system variables:
`production` or `preview`, or `local` for anything run on your machine (including local E2E runs
against `next start`). Filter by environment in Sentry to keep local noise out. Browser events go
straight to Sentry, not through the app, so they cost no function time. Ad blockers may drop some.

Server code logs through `log` from `src/lib/logger.ts`, never `console`. Each entry goes to
**Sentry → Explore → Logs** with its attributes, linked to the request's trace, and to Vercel's
runtime logs as one JSON line. Pass a caught error as `error`. At error level it also opens a
Sentry issue. Debug entries only print locally. Better Auth's own logs go through the same logger.

### Protect `main`

**Settings → Branches → Add rule** for `main`: require a pull request and require the
`Lint, typecheck, unit tests, build` and `E2E (Playwright)` checks to pass.

## Done when

- Every PR gets a green CI run and a preview URL backed by the `dev` database
- Merging to `main` deploys production automatically

## Cost notes

Free tiers on Vercel (Hobby) and Neon cover development. Vercel Hobby is non-commercial, so plan for
Pro or a later DevOps stage before charging customers.
