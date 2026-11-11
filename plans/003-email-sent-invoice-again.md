# Plan 003: A sent invoice can be emailed to its client again

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- "src/app/(app)/invoices/actions.ts" src/lib/invoices/email.tsx src/components/invoices/invoice-actions.tsx src/components/invoices/invoice-view.tsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

The invoice email (a link to the public invoice, with the PDF attached) is
sent in exactly one place: inside the "send" action, at the moment a draft
becomes a sent invoice. If email was off, delivery failed, or the client had
no address at that moment, there is no way to email that invoice later. The
user can only copy the link by hand. Production has had email off so far, so
every invoice sent there is in this state. After this plan, a sent invoice's
page has an "Email invoice" button that sends the same email again and logs
it in the invoice's activity. Payment reminders (roadmap Phase 5) will reuse
the same path.

## Current state

- `src/lib/invoices/email.tsx` — builds and sends the invoice email. Returns
  the address it went to, or `undefined` when it didn't go:

```tsx
// src/lib/invoices/email.tsx:11-23
type SentInvoice = NonNullable<Awaited<ReturnType<typeof getInvoice>>>

// Emails a sent invoice to its client: a link to the public view, with the
// PDF attached. Resolves to the address it went to, or undefined when it
// didn't go: email is off, the client has no address, or delivery failed.
// The invoice stays sent either way; the business can share the link.
export async function emailInvoice(invoice: SentInvoice) {
  const to = invoice.clientDetails?.email
  const business = invoice.businessDetails
  if (!emailEnabled || !to || !invoice.number || !invoice.publicToken) {
    return undefined
  }
```

- `src/lib/email/send.ts` — exports `emailEnabled` (a boolean: true when a
  Resend key or the test outbox is configured).
- `src/app/(app)/invoices/actions.ts` — the invoice server actions
  (`'use server'`). The only caller of `emailInvoice` today:

```ts
// src/app/(app)/invoices/actions.ts:73-78
const number = await markInvoiceSent(organizationId, saved.id)
if (!number) return { status: 'error', message: gone }
const sent = await getInvoice(organizationId, saved.id)
const emailedTo = sent && (await emailInvoice(sent))
if (emailedTo) await recordInvoiceEmailed(organizationId, saved.id, emailedTo)
return { status: 'success', id: saved.id, number, emailedTo }
```

The shape every action in that file follows (use it as the pattern):

```ts
// src/app/(app)/invoices/actions.ts:154-164
export async function markVoid(id: string): Promise<InvoiceFormState> {
  const organizationId = await requireOrganizationId()
  if (!isUuid(id) || !(await voidInvoice(organizationId, id))) {
    return {
      status: 'error',
      message: 'Only invoices with nothing paid can be voided.',
    }
  }
  refresh()
  return { status: 'success' }
}
```

`InvoiceFormState` is `{ status: 'idle' | 'success' | 'error'; message?: string; fieldErrors?: … }`.

- `src/lib/invoices/queries.ts` — `getInvoice(organizationId, id)` returns the
  invoice (with `status`, `clientId`, `clientDetails`, `number`,
  `publicToken`) or `undefined`. `recordInvoiceEmailed(organizationId, id, to)`
  adds an "Emailed to …" entry to the invoice's activity log and returns
  `false` for drafts. Invoice `status` is one of
  `'draft' | 'sent' | 'paid' | 'void'`.
- `src/lib/clients/queries.ts` — `getClient(organizationId, id)` returns the
  client row (with `email: string | null`) or `undefined`.
- `src/components/invoices/invoice-actions.tsx` — client components
  (`'use client'`) for the buttons on a sent invoice's page. The pattern for a
  button that calls an action:

```tsx
// src/components/invoices/invoice-actions.tsx:86-99
function VoidInvoice({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function onConfirm(event: React.MouseEvent) {
    // Keep the dialog open until it's voided.
    event.preventDefault()
    startTransition(async () => {
      const result = await markVoid(id)
      setOpen(false)
      if (result.status === 'error') toast.error(result.message)
      else toast.success('Invoice voided')
    })
  }
```

and a plain button with a pending spinner:

```tsx
// src/components/invoices/invoice-actions.tsx:53-61
export function DuplicateButton({ id }: { id: string }) {
  const [pending, duplicate] = useDuplicateInvoice(id)
  return (
    <Button variant="outline" disabled={pending} onClick={duplicate}>
      {pending ? <Loader2 className="animate-spin" /> : <Copy />}
      Duplicate
    </Button>
  )
}
```

- `src/components/invoices/invoice-view.tsx` — the sent invoice's page. The
  button row is at lines 88–109: Copy link, Download PDF,
  `<DuplicateButton id={invoice.id} />`, then `<InvoiceActions … />`. `status`
  there is the display status (`'sent' | 'overdue' | 'partially_paid' | 'paid' | 'void'`).
- E2E tests (`e2e/`, Playwright): the test server writes every email to a
  folder instead of sending it. `linkFromEmail(to, subjectRegex, count)` from
  `e2e/outbox.ts` waits for the `count`-th matching email to `to`. `signUp(page)`
  and `test`/`expect` come from `e2e/fixtures.ts`. The invoice email's subject
  is `Invoice INV-0001 from <business name>`.
- Rules of this codebase that apply:
  - Every server action calls `requireOrganizationId()` (or `requireSession()`)
    itself; nothing else protects it.
  - Ids from the browser are checked with `isUuid` before any query.
  - Only the data-access modules may import `@/db` or `drizzle-orm`
    (`src/test/data-access.test.ts` fails otherwise). This plan adds no new
    query, so do not import them anywhere.
  - Code style: no semicolons, single quotes, 2 spaces. Apostrophes in user
    text are typographic (`’`), as in the existing messages.

## Commands you will need

- Format check: `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass
- One E2E file: `bunx playwright test e2e/invoice-email.spec.ts` → all pass
  (needs `.env.local` with `DATABASE_URL` and `BETTER_AUTH_SECRET`, and
  `bunx playwright install chromium` once). If port 3000 already has a dev
  server, it must have been started with `EMAIL_OUTBOX_DIR` set; otherwise
  stop it and let Playwright start its own.

## Scope

**In scope** (the only files you should modify):

- `src/lib/invoices/email.tsx`
- `src/app/(app)/invoices/actions.ts`
- `src/components/invoices/invoice-actions.tsx`
- `src/components/invoices/invoice-view.tsx`
- `e2e/invoice-email.spec.ts` (create)

**Out of scope** (do NOT touch):

- `src/lib/invoices/queries.ts` — no new query is needed.
- `e2e/invoices.spec.ts` — another branch (`feat/dashboard`) edits it; put the
  new test in its own file to avoid a merge conflict.
- `src/app/i/**` — the client's public page gets no button.
- The email template `src/emails/new-invoice.tsx` — the same email is sent.
- The row menu on the invoice list (`invoice-row-menu.tsx`) — not in this plan.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `feat/email-invoice-again` from `main`.
- Conventional commits, checked by commitlint. Suggested:
  `feat(invoices): email a sent invoice again`.
- Never run `git stash -u` in this repo.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Let `emailInvoice` take the address

In `src/lib/invoices/email.tsx`, give `emailInvoice` a second parameter with
the old value as its default, and delete the `const to = …` line:

```tsx
export async function emailInvoice(
  invoice: SentInvoice,
  // Where it goes: the address printed on the invoice unless given.
  to: string | null | undefined = invoice.clientDetails?.email,
) {
  const business = invoice.businessDetails
  if (!emailEnabled || !to || !invoice.number || !invoice.publicToken) {
    return undefined
  }
```

Leave the rest of the function as it is. The existing caller passes one
argument and keeps working.

**Verify**: `bun run typecheck` → exit 0.

### Step 2: Add the `emailSentInvoice` action

In `src/app/(app)/invoices/actions.ts`, add imports for `getClient` from
`@/lib/clients/queries` and `emailEnabled` from `@/lib/email/send`, then add
this exported action (place it after `sendInvoice`):

```ts
// Emails a sent invoice to its client again: after a failed delivery, or
// once email is set up or the client has an address. It goes to the
// client's current address, or else the one printed on the invoice.
export async function emailSentInvoice(
  id: string,
): Promise<InvoiceFormState & { emailedTo?: string }> {
  const organizationId = await requireOrganizationId()
  const invoice = isUuid(id) ? await getInvoice(organizationId, id) : undefined
  if (!invoice || invoice.status === 'draft' || invoice.status === 'void') {
    return { status: 'error', message: 'This invoice can’t be emailed.' }
  }
  if (!emailEnabled) {
    return { status: 'error', message: 'Email isn’t set up on this server.' }
  }
  const client = await getClient(organizationId, invoice.clientId)
  const to = client?.email ?? invoice.clientDetails?.email
  if (!to) {
    return {
      status: 'error',
      message: 'Add an email address to this client first.',
    }
  }
  const emailedTo = await emailInvoice(invoice, to)
  if (!emailedTo) {
    return {
      status: 'error',
      message: 'The email couldn’t be sent. Try again.',
    }
  }
  await recordInvoiceEmailed(organizationId, id, emailedTo)
  refresh()
  return { status: 'success', emailedTo }
}
```

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0;
`bun run test` → all pass (the data-access guard must still pass).

### Step 3: Add the button

In `src/components/invoices/invoice-actions.tsx`, import `emailSentInvoice`
next to `markVoid`, import the `Mail` icon from `lucide-react`, and export a
new component:

```tsx
// Emails the invoice to its client again, e.g. after a failed delivery.
export function EmailInvoiceButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()

  function onClick() {
    startTransition(async () => {
      const result = await emailSentInvoice(id)
      if (result.status === 'error') toast.error(result.message)
      else toast.success(`Emailed to ${result.emailedTo}`)
    })
  }

  return (
    <Button variant="outline" disabled={pending} onClick={onClick}>
      {pending ? <Loader2 className="animate-spin" /> : <Mail />}
      Email invoice
    </Button>
  )
}
```

In `src/components/invoices/invoice-view.tsx`, import `EmailInvoiceButton`
from the same module as `DuplicateButton`, and render it in the button row
directly after the "Download PDF" button and before `<DuplicateButton … />`:

```tsx
{
  status !== 'void' && <EmailInvoiceButton id={invoice.id} />
}
```

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0.

### Step 4: Add the E2E test

Create `e2e/invoice-email.spec.ts`. Model it on the test
`'sending emails the client a link they can open signed out'` in
`e2e/invoices.spec.ts` (read it first, around line 525, together with the
`fillLine` helper at the top of that file; copy the helper into the new file
rather than importing from a spec file).

One test, `'email a sent invoice again, to the client’s current address'`:

1. `await signUp(page)`.
2. Add a client **without** an email: go to `/clients/new`, fill `Name` with
   `Lovelace Ltd`, click the `Add client` button, expect URL `/clients`.
3. Go to `/invoices/new`, fill line 1 (description `Audit`, quantity `1`, unit
   price `50`), click `Mark as sent`, then click `Mark as sent` inside the
   `alertdialog`. Expect the text `INV-0001 marked as sent` (no email went
   out). The page is now the sent invoice; keep its URL
   (`const invoiceUrl = page.url()` after
   `await expect(page).toHaveURL(/\/invoices\/[0-9a-f-]{36}$/)`).
4. Click `Email invoice`. Expect the text
   `Add an email address to this client first.`
5. Give the client an address: go to `/clients`, click the link
   `Lovelace Ltd`, fill `Email` with
   `` `client-${crypto.randomUUID()}@example.com` ``, click `Save`, expect URL
   `/clients`.
6. Go back to `invoiceUrl`, click `Email invoice`. Expect the text
   `` `Emailed to ${clientEmail}` `` and that
   `await linkFromEmail(clientEmail, /^Invoice INV-0001 from /)` matches
   `/\/i\/[\w-]{32}$/`.
7. Expect the activity log to contain it:
   `page.getByRole('region', { name: 'Activity' }).getByRole('listitem')`
   `toContainText(['Sent', \`Emailed to ${clientEmail}\`])`.

**Verify**: `bunx playwright test e2e/invoice-email.spec.ts` → 1 passed.

## Test plan

- New: `e2e/invoice-email.spec.ts` (step 4). It covers the "no address" error,
  sending to the client's current address, and the activity entry.
- Existing: `bunx playwright test e2e/invoices.spec.ts -g "sending emails"` →
  still passes (the send flow's single-argument call is unchanged).
- `bun run test` → all unit tests pass.

## Done criteria

- [ ] `grep -n "export async function emailSentInvoice" "src/app/(app)/invoices/actions.ts"` returns one match
- [ ] `grep -n "requireOrganizationId()" "src/app/(app)/invoices/actions.ts" | wc -l` is one more than before this plan (8, was 7)
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test` all exit 0
- [ ] `bunx playwright test e2e/invoice-email.spec.ts` → 1 passed
- [ ] `git status --short` shows only the in-scope files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The excerpts above don't match the live files.
- The fix seems to need a new database query or an import of `@/db` /
  `drizzle-orm` outside `src/lib/invoices/queries.ts`.
- The E2E test can't run because the database or the outbox isn't available,
  after one honest attempt. Report it; do not mark the plan DONE.
- A button label or form label in step 4 doesn't exist in the app (the UI has
  drifted). Report which one.

## Maintenance notes

- The button sends on one click, with no confirmation dialog. If users email
  clients by accident, wrap it in the same `AlertDialog` the Void button uses.
- There is no limit on how often an invoice can be emailed. Phase 5
  (reminders) adds a sent-reminders table; consider a small cooldown then.
- The row "⋯" menu on the invoice list has no "Email" entry yet; add one there
  if users ask.
- Reviewer: check that the action reads the invoice through `getInvoice` with
  the session's organization (tenant isolation) and never takes an address
  from the browser.
