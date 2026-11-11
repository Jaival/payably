# Plan 001: The seed gives the demo account clients and invoices in every status

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- src/db/seed.ts README.md src/lib/invoices/queries.ts src/lib/clients/queries.ts`
> If any of these files changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

`bun run db:seed` creates a demo user, an organization and a business profile,
and nothing else. The demo account opens on "No invoices yet" and "Add a client
first", so nobody (a developer, a reviewer, an agent doing visual work) can see
the invoice list, the invoice page, the public invoice or the PDF without
typing data in by hand. After this plan the seed also creates three clients and
seven invoices that cover every status. Plan 005 (new colors) needs these
screens to check its work.

## Current state

- `src/db/seed.ts` — the seed script, run with `bun run db:seed`. It is the
  whole file below (67 lines). CI runs it twice in a row to prove it is safe to
  run more than once (`.github/workflows/ci.yml`: `bun run db:seed && bun run db:seed`).

```ts
// src/db/seed.ts:1-25
// Seeds a demo user with an organization and business profile.
// Run with `bun run db:seed`. Safe to run more than once.
import { hashPassword } from 'better-auth/crypto'
import { eq } from 'drizzle-orm'

import { db } from '.'
import { account, businessProfile, member, organization, user } from './schema'

if (process.env.VERCEL_ENV === 'production') {
  throw new Error('Refusing to seed the production database')
}

const demo = {
  name: 'Demo User',
  email: 'demo@invoicely.dev',
  password: 'demo-password-123',
}

const existing = await db.query.user.findFirst({
  where: eq(user.email, demo.email),
})

if (existing) {
  console.log(`Seed skipped: ${demo.email} already exists`)
} else {
  await db.transaction(async (tx) => {
    // ...inserts user, account, organization (name 'Demo Studio'), member
    // (role 'owner') and businessProfile (currency 'EUR', no time zone)
  })
  console.log(`Seeded ${demo.email} / ${demo.password}`)
}

await db.$client.end()
```

- `src/lib/clients/queries.ts` — `createClient(organizationId, values)` returns
  the new client's id. `values` is `ClientValues`: `name: string`, and
  `email`, `taxId`, `addressLine1`, `addressLine2`, `city`, `region`,
  `postalCode`, `country`, `notes`, each `string | null` (all keys required).
- `src/lib/invoices/queries.ts` — the functions to use. All take the
  organization id first:
  - `listInvoices(organizationId, today, { limit })` → rows.
  - `createInvoice(organizationId, values)` → the draft's id. `values` is
    `{ clientId, currency, issueDate, dueDate, notes, terms, lines }`; dates are
    `'YYYY-MM-DD'` strings; `notes` and `terms` are `string | null`; each line
    is `{ description, quantity, unitPrice, taxRate, discountRate }`.
  - `markInvoiceSent(organizationId, id)` → the invoice number
    (`INV-0001`, ...). It does not send email.
  - `getInvoice(organizationId, id)` → the invoice, with `total`.
  - `recordPayment(organizationId, id, { amount, receivedOn, method, reference })`
    → `'paid' | 'recorded' | 'too_much' | undefined`. `method` is one of
    `'bank_transfer' | 'card' | 'cash' | 'cheque' | 'other'`.
  - `voidInvoice(organizationId, id)` → boolean.
- Units (from `src/lib/money.ts`): amounts are integer minor units (cents),
  quantities are thousandths (`1000` = 1, `1500` = 1.5), rates are basis
  points (`1900` = 19%).
- `src/lib/dates.ts` — `today()` returns today's date in UTC as
  `'YYYY-MM-DD'`; `addDays(isoDate, days)` adds days (negative allowed).
- Database constraints that matter: `due_date >= issue_date`; an invoice can
  be sent only when its total is above 0; payments must be `> 0` and never add
  up to more than the total.
- Convention: only `src/db/**`, tests, and the four data-access modules may
  import `@/db` or `drizzle-orm` (enforced by `src/test/data-access.test.ts`).
  `src/db/seed.ts` is inside `src/db/`, so it may. Use the query functions
  above for clients and invoices rather than raw inserts: they keep numbering,
  totals and status rules right.
- The `@/` import alias maps to `src/` (`tsconfig.json`), and Bun resolves it
  when running `bun src/db/seed.ts`.
- Code style: no semicolons, single quotes, 2 spaces, trailing commas
  (Prettier). Comments say why, in plain short sentences, like the excerpt.

## Commands you will need

- Install: `bun install --frozen-lockfile` → exit 0
- Format check: `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass
- Seed: `bun run db:seed` → exit 0 (needs `DATABASE_URL` and
  `BETTER_AUTH_SECRET`, normally from `.env.local`)

## Scope

**In scope** (the only files you should modify):

- `src/db/seed.ts`
- `README.md` (one table row)

**Out of scope** (do NOT touch):

- `src/lib/**` — the query functions already do everything needed.
- `e2e/**` — E2E tests create their own users; they must not depend on the
  seed.
- `drizzle/**` and `src/db/schema/**` — no schema change is needed.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `chore/seed-demo-data` from `main`.
- Conventional commits, checked by commitlint. Example from this repo:
  `feat(docker): compose setup with db, migrate and web, plus README`.
  Suggested: `chore(db): seed demo clients and invoices`.
- Never run `git stash -u` in this repo (`next dev` recreates `AGENTS.md` and
  blocks the restore).
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Find the demo organization whether or not the user already existed

Restructure `src/db/seed.ts` so that after the existing `if (existing) … else …`
block the script knows the demo organization's id in both cases. Read it from
the `member` table by the demo user's id:

```ts
const [{ organizationId }] = await db
  .select({ organizationId: member.organizationId })
  .from(member)
  .innerJoin(user, eq(user.id, member.userId))
  .where(eq(user.email, demo.email))
  .limit(1)
```

Keep the production guard, the `demo` object and the user/organization
transaction exactly as they are.

**Verify**: `bun run typecheck` → exit 0.

### Step 2: Add the sample clients and invoices, once

Below step 1's lookup, add the sample data, guarded so a second run adds
nothing:

```ts
const today = todayIn()
const seeded = await listInvoices(organizationId, today, { limit: 1 })
if (seeded.length > 0) {
  console.log('Sample invoices skipped: the demo account already has invoices')
} else {
  // create clients, then invoices
}
```

Import with the alias: `createClient` from `@/lib/clients/queries`;
`createInvoice`, `getInvoice`, `listInvoices`, `markInvoiceSent`,
`recordPayment`, `voidInvoice` from `@/lib/invoices/queries`; `addDays` and
`today as todayIn` from `@/lib/dates`.

Clients (every key of `ClientValues` must be present; use `null` for the
rest):

1. `Northwind Studio`, email `billing@northwind.example`, city `Hamburg`,
   country `DE`
2. `Aster & Finch GmbH`, email `accounts@asterfinch.example`, city `Munich`,
   country `DE`
3. `Lumen Labs`, no email, city `Austin`, country `US`

Invoices, created and sent in this order (so numbers are stable). `t` is
`today`; dates use `addDays(today, n)`. Every line has `discountRate: 0`.
`notes` and `terms` are `null` unless stated.

1. **Overdue** — client 1, EUR, issue `t-45`, due `t-15`. Line: `Brand identity`,
   quantity `1000`, unit price `240000`, tax `1900`. Then `markInvoiceSent`.
2. **Sent** — client 2, EUR, issue `t-5`, due `t+25`, terms
   `Payment within 30 days.` Line: `Website design (hours)`, quantity `40000`,
   unit price `8500`, tax `1900`. Then `markInvoiceSent`.
3. **Part paid** — client 1, EUR, issue `t-10`, due `t+20`. Line:
   `Monthly retainer`, quantity `1000`, unit price `150000`, tax `1900`. Then
   `markInvoiceSent`, then `recordPayment` with `amount: 50000`,
   `receivedOn: addDays(today, -3)`, `method: 'bank_transfer'`,
   `reference: null`.
4. **Paid** — client 3, EUR, issue `t-40`, due `t-10`. Line: `Workshop day`,
   quantity `2000`, unit price `60000`, tax `1900`. Then `markInvoiceSent`,
   then read the total with `getInvoice` and `recordPayment` for exactly that
   total, `receivedOn: addDays(today, -12)`, `method: 'card'`,
   `reference: null`.
5. **Void** — client 2, EUR, issue `t-20`, due `t+10`. Line: `Consulting (hours)`,
   quantity `3000`, unit price `12000`, tax `1900`. Then `markInvoiceSent`,
   then `voidInvoice`.
6. **Overdue, second currency** — client 3, USD, issue `t-35`, due `t-5`. Line:
   `Illustration set`, quantity `1000`, unit price `75000`, tax `0`. Then
   `markInvoiceSent`.
7. **Draft** — client 3, USD, issue `t`, due `t+30`. Line: `Logo animation`,
   quantity `1000`, unit price `90000`, tax `0`. Do not send it.

`createInvoice` returns `undefined` only when the client is not in the
organization; that cannot happen here, so throw if it does
(`throw new Error('Seed: could not create an invoice')`). Do the same if
`markInvoiceSent` returns `undefined`.

End with one log line, e.g. `console.log('Seeded 3 clients and 7 invoices')`.
Keep `await db.$client.end()` as the last statement of the file. Update the
file's top comment to say it also seeds sample clients and invoices.

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0.

### Step 3: Run the seed twice

Run `bun run db:seed` two times.

**Verify**: both runs exit 0. The second run prints
`Sample invoices skipped: the demo account already has invoices`.

If `DATABASE_URL` is not available in your environment (no `.env.local`),
skip this step, say so in your report, and rely on CI, which runs the seed
twice against a fresh database.

### Step 4: Update the README row

In `README.md`, in the Scripts table, change the `bun run db:seed` description
from `Seed a demo user and organization` to
`Seed a demo user with sample clients and invoices`. Run
`bunx prettier --write README.md` so the table stays aligned.

**Verify**: `bun run format:check` → exit 0.

## Test plan

- No new test file. The seed is exercised by CI's "Seed (twice, to check it is
  idempotent)" step, which fails if either run throws.
- `bun run test` → all existing unit tests still pass (the data-access guard
  in `src/test/data-access.test.ts` must still pass; it ignores `src/db/`).

## Done criteria

- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test` all exit 0
- [ ] `bun run db:seed` run twice exits 0 both times (or step 3 skipped and reported)
- [ ] `grep -n "markInvoiceSent" src/db/seed.ts` returns at least one match
- [ ] `git status --short` shows only `src/db/seed.ts`, `README.md` and `plans/README.md` modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `src/db/seed.ts` no longer matches the excerpt above.
- `bun src/db/seed.ts` fails to resolve an `@/…` import. Do not rewrite the
  query logic with raw inserts; report it.
- Any query function returns `'too_much'` or `undefined` for the data above:
  the amounts in this plan are wrong, report which one.
- The seed would run against production (`VERCEL_ENV === 'production'`).

## Maintenance notes

- Locally, `DATABASE_URL` points at the shared Neon `dev` branch, which
  preview deployments also use. Running the seed there adds sample invoices to
  the demo account for everyone using that branch. That is intended.
- The sample dates are relative to the day the seed runs, so the "overdue"
  invoices get more overdue over time and "due in 25 days" eventually becomes
  overdue. Reseeding a fresh database fixes it.
- If a new invoice status or payment source is added (Stripe payments are
  planned), add one sample for it here.
