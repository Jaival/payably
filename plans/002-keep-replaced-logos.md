# Plan 002: Replacing or removing the business logo no longer breaks sent invoices

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- "src/app/(app)/settings/business/actions.ts"`
> If the file changed since this plan was written, compare the "Current
> state" excerpt against the live code before proceeding; on a mismatch,
> treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

When an invoice is sent, the business's details are copied onto it, including
the logo's URL, "so later edits to either don't change invoices already sent"
(`src/db/schema/invoices.ts`). But when the user later replaces or removes
their logo, the settings action deletes the old logo file from Vercel Blob.
Every invoice sent before that still points at the deleted file, so its PDF
(the download, the client's public link, and the copy attached to emails)
loses its logo or fails to render. The fix is to stop deleting replaced
logos. The cost is one orphaned file of at most 512 KB per logo change.

## Current state

- `src/app/(app)/settings/business/actions.ts` — server action that saves the
  business profile and uploads the logo. The deletion is at lines 60–71:

```ts
// src/app/(app)/settings/business/actions.ts:3-14
import { env } from '@/env/server'
import {
  businessProfileSchema,
  detectLogoType,
  LOGO_MAX_BYTES,
} from '@/lib/business-profile'
import { log } from '@/lib/logger'
import { getBusinessProfile, upsertBusinessProfile } from '@/lib/organization'
import { requireOrganizationId } from '@/lib/session'
import { del, put } from '@vercel/blob'
import { refresh } from 'next/cache'
import * as z from 'zod'
```

```ts
// src/app/(app)/settings/business/actions.ts:60-74
const previous = await getBusinessProfile(organizationId)
await upsertBusinessProfile(organizationId, {
  ...parsed.data,
  ...(logoUrl !== undefined && { logoUrl }),
})

// Clean up the replaced logo. A failure only leaves an orphaned file.
if (logoUrl !== undefined && previous?.logoUrl) {
  await del(previous.logoUrl).catch((error) =>
    log.warn('Could not delete old logo', { organizationId, error }),
  )
}

refresh()
return { status: 'success' }
```

- Where the copied URL is written: `src/lib/invoices/queries.ts:362-364`
  (`businessDetails` gets `logoUrl: profile.logoUrl` when the invoice is
  sent). Where it is read: `src/components/invoices/invoice-pdf.tsx:190-192`
  (`<Image src={business.logoUrl} … />`). Do not change either.
- Uploads already get a unique name (`addRandomSuffix: true` at line 99), so a
  new logo never overwrites an old one.
- Code style: no semicolons, single quotes, 2 spaces. Comments say why, in
  plain short sentences.

## Commands you will need

- Format check: `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass

## Scope

**In scope** (the only file you should modify):

- `src/app/(app)/settings/business/actions.ts`

**Out of scope** (do NOT touch):

- `src/lib/invoices/queries.ts`, `src/components/invoices/invoice-pdf.tsx` —
  the snapshot and the PDF are correct; the deletion is the bug.
- `e2e/business.spec.ts` — its "upload and remove a logo" test checks the
  settings page only and still passes.
- Any "delete the logo only if no invoice uses it" logic. It needs a new
  database query, a tenant-isolation probe and tests, to save at most 512 KB
  per logo change. Not worth it; do not build it.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `fix/keep-replaced-logos` from `main`.
- Conventional commits, checked by commitlint. Suggested:
  `fix(settings): keep replaced logos so sent invoices keep theirs`.
- Never run `git stash -u` in this repo.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Remove the deletion

In `src/app/(app)/settings/business/actions.ts`:

1. Delete the `const previous = await getBusinessProfile(organizationId)` line.
2. Delete the whole "Clean up the replaced logo" block (the comment, the `if`
   and the `del(...)` call).
3. In their place, above the `upsertBusinessProfile` call, add this comment:

```ts
// A replaced or removed logo's file is kept: invoices already sent copied
// its URL, and their PDFs still load it.
```

4. Fix the imports: `del` is no longer used, so the Blob import becomes
   `import { put } from '@vercel/blob'`. `getBusinessProfile` and `log` are no
   longer used in this file; remove them from their import lines (keep
   `upsertBusinessProfile`).

**Verify**: `bun run lint` → exit 0 (it fails on unused imports) and
`bun run typecheck` → exit 0.

### Step 2: Confirm nothing else deletes logos

**Verify**: `grep -rn "del(" src --include=*.ts --include=*.tsx` → no matches.

## Test plan

- No new test. The action needs a signed-in session and a Blob token, and the
  repo has no unit tests for server actions; the change is a removal.
- `bun run test` → all existing tests pass.

## Done criteria

- [ ] `grep -rn "del(" src --include=*.ts --include=*.tsx` returns no matches
- [ ] `grep -n "@vercel/blob" "src/app/(app)/settings/business/actions.ts"` shows `import { put } from '@vercel/blob'`
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test` all exit 0
- [ ] `git status --short` shows only the in-scope file and `plans/README.md` modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Lines 60–71 of the action no longer match the excerpt.
- `log` or `getBusinessProfile` turn out to be used elsewhere in the file
  after the removal (then keep that import and say so).
- Another place in `src/` deletes blobs.

## Maintenance notes

- Logos replaced before this fix are already deleted. Invoices sent with them
  still point at dead URLs. This plan does not repair those; if Sentry shows
  PDF render errors for old invoices, the follow-up is to make
  `invoice-pdf.tsx` skip a logo that fails to load.
- Phase 4's launch checklist has "Account deletion and data export". Account
  deletion is the right place to delete all of an organization's logo files
  (everything under `logos/<organizationId>/`).
- When file storage moves to S3 (AWS stage), the same rule applies: never
  delete a logo an invoice may reference.
