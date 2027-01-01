# Handoff: Stripe Connect (2026-12-31)

ROADMAP Phase 4, steps 4 to 6. No Stripe code exists yet, only the payment tables.

## Done

- Live in production on 2026-12-31: account and sign-up changes (#73, #74, #78, #80), daily limits and clean-up of accounts and public pages (#75), embedded PDF fonts (#79), package updates (#81).
- Payment reminders run each day at 09:00 Berlin time through a Vercel schedule (#77).
- Phase 4, step 3: `payment.source`, a unique Stripe payment intent ID, the `stripe_event` table, and the "Overpaid by" notice.

## Next

1. The user makes a Stripe test account with Connect turned on, then gives the test keys through `request_secret`. The user adds them to Vercel with `vercel env add`.
2. Look up the current Stripe API for connected accounts with the full Dashboard, where Stripe carries losses and fees. Save the answer in `docs/research/`. The API for creating accounts has changed, so do not work from memory.
3. Step 4, one PR: connect from the business settings, and keep the account status current with `account.updated`.
4. Step 5, one PR: "Pay now", Checkout and the webhook together. The same PR changes the privacy policy (`src/app/(legal)/privacy/page.tsx:113`) and the terms, and sets `legalUpdated`. Show the user the wording first.
5. Step 6: webhook tests, the listener script, and one manual run on staging.

## Decided

Direct charges on the user's own account, no platform fee, no automatic refunds. The webhook always records money that arrived. See "Stripe Connect setup" and "Overpayment policy" in `ROADMAP.md`.

## Open decisions

- The staging URL for Stripe webhooks: previews are behind Vercel Deployment Protection.
- Whether a business that has not finished Stripe onboarding sees a reminder in the app.
- Phase 4, step 1 is open until the user has tested sign-up, password reset and an invoice email in production.

## Gotchas

- The content security policy has `form-action 'self'` (`next.config.ts:24`). A form that redirects to Stripe can be blocked; test it in a browser.
- Each query filters by organization. The webhook has no session, so it must find the organization from the connected account ID and check that the invoice belongs to it.
- `recordPayment` caps payments at the balance and takes only invoices with status `sent`. Payments from the webhook need their own path, also for paid and void invoices.
- A new public route needs an entry in `src/test/auth-guard.test.ts`. New tables with business data belong in the tenant isolation test, the data export and account deletion (`src/lib/account.ts`).
- `src/lib/daily-limits.ts` has the pattern for limits on public actions.
- A preview build migrates the shared `dev` database, and a merge to `main` migrates production. Keep migrations expand-only.
- Run the app only with a throwaway local Postgres 18, never `.env.local`. The `verify` skill has the steps.
- The cross-check skill is paused until the user resumes it.
- Local bun may be newer than the pinned 1.3.14. After a package change, check with `bunx bun@1.3.14 install --frozen-lockfile`.

## Read first

- `ROADMAP.md`, Phase 4
- `src/db/schema/payments.ts`
- `src/lib/invoices/queries.ts` (`recordPayment`, `removePayment`, `getPublicInvoice`)
- `src/app/i/[token]/page.tsx`
- `src/app/(app)/settings/business/actions.ts`
