# Plan 004: A test fails when a signed-in page, route or action skips the session check

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- src/app src/test src/lib/session.ts`
> If files under these paths changed since this plan was written, re-run the
> inventory command in "Current state" and compare; a new page, route or
> action file is expected drift (the test must cover it), but a change to
> `src/lib/session.ts` is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

Nothing central protects the signed-in part of the app. There is no
middleware; each page, route handler and server action must call
`requireSession()` or `requireOrganizationId()` itself. Today that rule lives
in one comment. Server actions are the sharp edge: each exported function in
a `'use server'` file is a public HTTP endpoint, and a layout's check does not
protect it. New unauthenticated surface is coming (a Stripe webhook, a "Pay
now" route), written mostly by agents. This plan adds a unit test that reads
the source files and fails when the rule is broken, the same way an existing
test already guards database access.

## Current state

- `src/lib/session.ts` — the rule, as a comment:

```ts
// src/lib/session.ts:12-19
// For pages that need a signed-in user. Nothing else gates the signed-in
// routes, so every page, route handler and action calls this (or
// requireOrganizationId) itself.
export async function requireSession() {
  const session = await getSession()
  if (!session) redirect('/sign-in')
  return session
}
```

- `src/test/data-access.test.ts` — the existing source-reading guard. **Model
  the new test on it** (same imports, same `sourceFiles` helper, same style):

```ts
// src/test/data-access.test.ts:1-3, 21-42
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { expect, it } from 'vitest'

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

it('queries the database only from the data access modules', () => {
  const importers = sourceFiles('src')
    .map((path) => relative('.', path).split(sep).join('/'))
    // ...
    .filter((path) => databaseImport.test(readFileSync(path, 'utf8')))

  expect(importers.toSorted()).toEqual(dataAccess)
})
```

- Inventory at the planned commit. Signed-in area, `src/app/(app)/`:
  - Pages (`page.tsx`): `clients/[id]`, `clients/new`, `clients`, `dashboard`,
    `invoices/[id]`, `invoices/new`, `invoices`, `settings/appearance`,
    `settings/business`, `settings`, `settings/profile`.
  - Route handlers (`route.ts`): `invoices/[id]/pdf/route.ts`.
  - Server actions (`actions.ts`): `clients/actions.ts`,
    `invoices/actions.ts`, `settings/appearance/actions.ts`,
    `settings/business/actions.ts`. Every `export async function` in them
    calls `requireOrganizationId()` or `requireSession()` today.
  - Two pages have no check of their own today:
    `src/app/(app)/clients/new/page.tsx` (renders an empty client form) and
    `src/app/(app)/settings/page.tsx` (only `redirect('/settings/profile')`).
- Public area (no session by design), everything else under `src/app/`:
  - Route handlers: `src/app/api/auth/[...all]/route.ts` (Better Auth's own
    endpoints) and `src/app/i/[token]/pdf/route.ts` (the client's public PDF;
    the unguessable token is the key).
  - Pages: `src/app/page.tsx`, `src/app/i/[token]/page.tsx`, and the four
    under `src/app/(auth)/`.
- Re-create the inventory with:
  `git ls-files src/app | grep -E "(page\.tsx|route\.ts|actions\.ts)$"`
- Unit tests are Vitest files matching `src/**/*.test.{ts,tsx}` (not
  `*.db.test.ts`), run with `bun run test`. Tests run from the repo root, so
  relative paths like `'src/app'` work (the existing guard relies on this).
- Code style: no semicolons, single quotes, 2 spaces. Comments say why.

## Commands you will need

- Format check: `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass
- One file: `bunx vitest run --project unit src/test/auth-guard.test.ts` → all pass

## Scope

**In scope** (the only files you should modify):

- `src/test/auth-guard.test.ts` (create)
- `src/app/(app)/clients/new/page.tsx` (add the check)
- `src/app/(app)/settings/page.tsx` (add the check)

**Out of scope** (do NOT touch):

- `src/lib/session.ts`, `src/lib/auth.ts` — the check itself is correct.
- Adding middleware or a `proxy.ts`. The per-file check is this repo's
  deliberate design; this plan enforces it, it does not replace it.
- Any other page, route or action. They already comply; if the new test says
  one does not, that is a STOP condition, not something to fix here.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `test/auth-guard` from `main`.
- Conventional commits, checked by commitlint. Suggested:
  `test: fail when a signed-in page, route or action skips the session check`.
- Never run `git stash -u` in this repo.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Give the two unguarded pages their own check

`src/app/(app)/clients/new/page.tsx`: make the component `async`, import
`requireSession` from `@/lib/session`, and call `await requireSession()` as
its first statement.

`src/app/(app)/settings/page.tsx`: same, before the `redirect(...)`:

```tsx
import { requireSession } from '@/lib/session'
import { redirect } from 'next/navigation'

export default async function SettingsPage() {
  await requireSession()
  redirect('/settings/profile')
}
```

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0.

### Step 2: Write the guard test

Create `src/test/auth-guard.test.ts` with three tests. Copy the
`sourceFiles` helper from `src/test/data-access.test.ts` (do not import from a
test file). Normalize paths to forward slashes exactly as that file does, so
the test passes on Windows too.

Use one regular expression for "has a session check":

```ts
// A call to either of the two helpers in src/lib/session.ts.
const sessionCheck = /\brequire(?:Session|OrganizationId)\(/
```

1. `'every signed-in page and route handler checks the session itself'` —
   take the files under `src/app/(app)` whose name is `page.tsx` or
   `route.ts`; collect those whose content does not match `sessionCheck`;
   expect that list `toEqual([])`.
2. `'every server action checks the session itself'` — take the files under
   `src/app` whose name is `actions.ts`. For each file, split the content
   into one chunk per exported function: find every index where
   `/^export async function (\w+)/gm` matches; a function's chunk runs from
   its match to the next match (or the end of the file). Collect
   `` `${path}: ${name}` `` for every chunk that does not match
   `sessionCheck`; expect that list `toEqual([])`. Also expect each
   `actions.ts` file to start with `'use server'` and to contain at least one
   exported function (so a renamed export style can't slip past the regex).
3. `'only the listed pages and routes are open to signed-out visitors'` —
   take the files under `src/app` but **not** under `src/app/(app)` whose
   name is `page.tsx` or `route.ts`; expect the sorted list `toEqual` this
   list (sorted the same way, with `toSorted()` on both sides):

```ts
// Open without a session, on purpose. Adding a file here is a decision:
// say in the PR what protects it instead (a token, a signature, nothing).
const publicEntries = [
  'src/app/(auth)/forgot-password/page.tsx',
  'src/app/(auth)/reset-password/page.tsx',
  'src/app/(auth)/sign-in/page.tsx',
  'src/app/(auth)/sign-up/page.tsx',
  'src/app/api/auth/[...all]/route.ts',
  'src/app/i/[token]/page.tsx',
  'src/app/i/[token]/pdf/route.ts',
  'src/app/page.tsx',
]
```

Put a short comment at the top of the file that states the rule and points
to `src/lib/session.ts`.

**Verify**: `bunx vitest run --project unit src/test/auth-guard.test.ts` → 3 passed.

### Step 3: Prove the test can fail

Temporarily delete the `await requireSession()` line you added to
`src/app/(app)/clients/new/page.tsx` and run the test file again.

**Verify**: test 1 fails and names `src/app/(app)/clients/new/page.tsx`.
Then restore the line and run again → 3 passed. `git diff` must show the line
present.

## Test plan

- New: `src/test/auth-guard.test.ts` with the three tests above.
- `bun run test` → everything passes, including the existing
  `src/test/data-access.test.ts`.

## Done criteria

- [ ] `bunx vitest run --project unit src/test/auth-guard.test.ts` → 3 passed
- [ ] `grep -c "requireSession" "src/app/(app)/clients/new/page.tsx" "src/app/(app)/settings/page.tsx"` shows at least 2 for each file (import + call)
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test` all exit 0
- [ ] `git status --short` shows only the three in-scope files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Test 1 or 2 fails on a file other than the two pages named in step 1. That
  is a real unguarded entry point: report the file and function; do not
  "fix" it with a guess.
- Test 3's actual list differs from `publicEntries` (a new public page or
  route exists, for example a Stripe webhook). Report it; the owner decides
  whether it belongs on the list.
- `src/lib/session.ts` changed, or the helpers were renamed.

## Maintenance notes

- The check is textual. A file that mentions `requireSession(` only in a
  comment would pass. Reviewers still read the code; the test catches the
  common mistake (forgetting), not a determined one.
- In test 2, the last exported function's chunk runs to the end of the file,
  so it includes any private helper functions below it. Keep private helpers
  free of session calls, or the last export could pass by accident.
- When the Stripe webhook and "Pay now" routes arrive (roadmap Phase 4, step
  5), add them to `publicEntries` with a comment naming what protects each
  (signature verification, the invoice's public token).
- Layouts are not checked on purpose: a layout's check does not protect
  pages on client-side navigation, which is why every page has its own.
