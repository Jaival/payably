# Review guide

## Worst failure

One business sees or changes another business's invoices, clients, payments or settings. Every query must filter by `organizationId` (`src/lib/invoices/queries.ts:44-45`), and that id must come from `requireOrganizationId()` (`src/lib/session.ts:24-27`) and never from a form field or URL. A missing filter, or an id taken from the request, is always Important. A wrong amount shown or stored (money math, payments, totals) is also always Important: customers are billed from it.

## Rules

- A claim about behavior needs a file and line. If you cannot cite one, say it is a guess.
- If a bug is part of a pattern (for example a query that skips the organization filter), say so and list the other places you found it.
- Style is a nit. Report at most five nits, and none if there is an Important finding.
- Do not comment on lockfiles (`bun.lock`), `drizzle/meta/*`, or what CI already checks (format, lint, typecheck, unit tests, build, migration drift).

## Risky paths to check

- `src/lib/*/queries.ts`: tenant filter on every select, update and delete, including follow-up updates by `id` alone (`queries.ts:438`, `queries.ts:477`) that rely on an earlier org-scoped lookup.
- `src/app/**/actions.ts` and every route handler: each must call `requireSession()` or `requireOrganizationId()`. `src/test/auth-guard.test.ts` lists the public entries; a new entry there needs a stated reason.
- `src/app/i/[token]/` and `src/lib/invoices/queries.ts:235-241`: the public link is the only key. Check that it exposes no data beyond the invoice, and that drafts have no token.
- `src/lib/money.ts`: money is integer minor units, quantity in thousandths, rates in basis points. Flag floats, `Number` on amounts, or rounding changes. Coverage must stay 100%.
- `recordPayment`, `removePayment`, `markInvoiceSent`, `voidInvoice` in `src/lib/invoices/queries.ts`: they use row locks and status checks so two requests cannot overpay or number an invoice twice. Check that a change keeps the lock and the status guard.
- `drizzle/*.sql` and `src/db/schema/`: new tables need an organization link; a migration must not drop or rewrite data in place. The composite key `invoice_client_fk` stops an invoice billing another business's client.
- `src/lib/auth.ts`, `src/env/`: session, trusted origins and which env values are required.
