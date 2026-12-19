---
name: verify
description: Prove a code change works by running the app against a throwaway local Postgres with test data only. Use after any change to pages, actions, queries, money math or auth, before saying a change is done.
---

# Verify a change by running it

Do this in a fresh clone (or a clean worktree) of the branch. Never use `.env.local` or any real database. The app needs only the two values below. If a `.env.local` exists, stop and use another clone: Next.js and Playwright both read it.

## Setup (copy of the CI E2E job, local port 55439)

1. `bun install --frozen-lockfile` (bun version is pinned in package.json).
2. `docker run -d --name payably-verify-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=payably -p 55439:5432 postgres:18` (pick another host port if 55439 is taken; version 18 is required: the migrations use `uuidv7()`).
3. `until docker exec payably-verify-db pg_isready -U postgres -d payably; do sleep 2; done` (a short wait loop is fine here).
4. Set the env in the same shell for every later command:
   `export DATABASE_URL=postgres://postgres:postgres@localhost:55439/payably BETTER_AUTH_SECRET=ci-only-secret-not-used-anywhere-else-0000 CI=1`
   Check `echo $DATABASE_URL` says `localhost` before you go on.
5. `bun run db:migrate` applies the migrations in `drizzle/`.
6. `bun run db:seed` adds a demo user: `demo@payably.dev` / `demo-password-123`. It is safe to run twice.
7. `bun run build`, then `bunx playwright install chromium` (add `--with-deps` on Linux, as CI does).

`CI=1` makes Playwright start the production build with `bun run start` on port 3000 (`playwright.config.ts`). Port 3000 must be free. The config sets `EMAIL_OUTBOX_DIR` to `.email-outbox`, so sign-up and reset emails are written to files, not sent.

## Checks for every change

1. Static: `bun run typecheck`, `bun run lint`, `bun run test` (unit tests; `src/lib/money.ts` needs 100% coverage).
2. If you touched `src/db`, `src/lib/**/queries.ts` or `drizzle/`: `bun run test:db`. Also run `bunx drizzle-kit check && bun run db:generate && git diff --exit-code -- drizzle`; any diff means the schema and migrations are out of sync.
3. Run the existing E2E spec nearest your change, for example `bun run test:e2e e2e/invoices.spec.ts`. Run the whole suite (`bun run test:e2e`) when you changed shared code (auth, session, layout, money).
4. Exercise the changed part by hand. Write a throwaway spec such as `e2e/verify-tmp.spec.ts`. It imports `test`, `expect` and `signUp` from `./fixtures` and seeds data with the helpers in `e2e/seed.ts`. It must drive the changed screen or action and call `page.screenshot({ path: 'verify-out/<name>.png' })`. Run it with `bun run test:e2e e2e/verify-tmp.spec.ts`. Delete it and `verify-out/` before you commit.
5. Try one input that should fail, and confirm it is refused with a clear message and nothing is saved. Examples: a payment larger than the balance, an amount like `abc`, an invoice id or `/i/<token>` that belongs to another business (it must show not found), a signed-out visit to a signed-in page (it must go to `/sign-in`).
6. Report what you saw: the command, its output (pass or fail lines), and the screenshot path. Name what you did not check.

## Things that need real secrets

- Google sign-in (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`): not testable. Closest check: sign in with email and password, and run `e2e/auth.spec.ts`.
- Real email (`RESEND_API_KEY`): use the outbox. `e2e/outbox.ts` reads the files; `e2e/invoice-email.spec.ts` covers invoice email.
- Logo upload (`BLOB_READ_WRITE_TOKEN`) and Sentry: off without the secret. Say so in your report; check only that the app still works without them.

## Clean up

`docker rm -f payably-verify-db`. Stop any `bun run start` you began. If a command fails, read the error and change something before you run it again.
