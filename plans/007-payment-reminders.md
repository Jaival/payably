# Plan 007: Unpaid invoices remind the client by email, on the days the business picks

> **Status of this document**: a plan for ROADMAP Phase 5. Nothing is built.
> The owner answered question 1 on 2026-12-26; questions 2 to 9 are open. The
> steps assume the recommended answers.
>
> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If
> anything in "STOP conditions" occurs, stop and report. When done, update
> this plan's row in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 872b2a8..HEAD -- src/db/schema src/lib/email src/lib/invoices src/lib/organization.ts src/lib/account.ts src/test vercel.json`
> Compare any changed file with "Current state" before you start.

## Questions for the owner

Each has a recommended answer. Only the first, now answered, changes the order
of work.

1. **Do reminders come before or after Stripe?** The roadmap puts them after
   v1.0, so after Stripe Connect.
   **Answered 2026-12-26: before Stripe, right after email is live.** Reminders
   need email and nothing from Stripe. The advisor's note in `plans/README.md`
   suggests the same.
2. **Are reminders on by default?**
   **Recommended: off for every business, existing and new.** Clients should
   not get emails the business never chose to send. The settings suggest 3
   days before, on the due date and 7 days after.
3. **Which days can a business pick?**
   **Recommended: checkboxes for 7 and 3 days before, the due date, and 3, 7,
   14 and 30 days after.** Free numbers need more checks and add little.
4. **What time do they go out?**
   **Recommended: once a day at 09:00 Berlin time, for everyone.** Clients of a
   US business then get them at night. An hourly run that waits for 09:00 in
   each business's time zone can come when such users exist.
5. **Can the client stop reminders themselves?**
   **Recommended: no unsubscribe link.** A client who opts out still owes the
   invoice, and the business would not know why it went quiet. The footer says
   who sent it and that a reply reaches the business. See "Law and mailbox
   rules"; this is not legal advice.
6. **Can the business pause reminders for one invoice?**
   **Recommended: yes, in the first version.** Without it, a business that
   agreed to wait has to turn reminders off for all clients.
7. **Is the PDF attached?**
   **Recommended: no, only the link.** The public page has the PDF and shows the
   current balance.
8. **How firm is the text, and in which language?**
   **Recommended: one friendly English text for before, on and after the due
   date.** No late fees, no legal threat, no formal "Mahnung". The app is
   English only today.
9. **Which Resend plan?** Free allows 100 emails a day, shared with sign-up
   and password reset emails.
   **Recommended: stay on Free, send at most 50 reminders per run, and upgrade
   when the log says the cap was reached.** Otherwise reminders could use up
   the quota and block sign-ups.

## Status

- **Priority**: P1
- **Effort**: L (three PRs)
- **Risk**: MED — it emails other people's clients, unattended
- **Depends on**: ROADMAP Phase 4 step 1 (domain and email) for PR 3 only
- **Category**: feature
- **Planned at**: commit `872b2a8`, 2026-12-26

## Email is not live, and what that means

Checked on 2026-12-26 from the outside, without access to Vercel or Resend:

- The production sign-in page has no "Forgot password?" link. The page shows
  it only when `emailEnabled` is true, so production has no `RESEND_API_KEY`.
- The landing page and the privacy policy say email is not live yet.
- `payably.jaivalsaija.dev`, the domain the owner chose on 2026-12-22,
  resolves to an address but does not serve the app: HTTP gives 404 and HTTPS
  fails.
- There is no DKIM record at `resend._domainkey.payably.jaivalsaija.dev`,
  Resend's usual name, so the domain does not look verified.

So the order of work is:

1. **PR 1 and PR 2 can be built now.** Tests read emails from
   `EMAIL_OUTBOX_DIR`. In production the settings stay hidden and no job is
   scheduled, so nothing changes for users.
2. **The owner finishes Phase 4 step 1**: attach the domain, verify it in
   Resend, set `RESEND_API_KEY` and `EMAIL_FROM`, and confirm that a real
   sign-up email and a real invoice email arrive. Do not set the key before
   Resend verifies the domain: sign-up would then require an email that never
   arrives.
3. **PR 3 turns reminders on.** Merge it only after step 2. An unattended job
   must not be the first thing to test a new sending domain.

## Why this matters

"Get paid faster" is the product's promise. Today the app shows who is late,
and the business still has to write to each client by hand.

**Done when** an overdue invoice sends its reminders on schedule, once each,
and they show on its timeline.

## Current state

- `src/lib/email/send.ts` — `emailEnabled`, and `sendEmail()`, which returns
  `true` or `false` and never throws for a refused email. It passes no
  idempotency key.
- `src/lib/invoices/email.tsx` — `emailInvoice(invoice, to)`: the model for the
  reminder's sender (reply-to the business, link to the public page).
- `src/app/(app)/invoices/actions.ts` — `emailSentInvoice` picks the address:
  the client's current one, or else the one printed on the invoice.
- `src/emails/layout.tsx` — `ActionEmail`, the shared layout with a footnote.
- `src/db/schema/invoices.ts` — `invoiceEventTypes`, repeated in the check
  constraint `invoice_event_type_valid`. A sent invoice can't be edited, so its
  due date never changes.
- `src/lib/invoices/activity.ts` — `describeEvent()` puts events into words; its
  `switch` makes the typecheck fail until a new type is handled.
- `src/db/schema/business.ts` — `business_profile`, with a nullable `time_zone`
  (unset means UTC). An organization may have no profile yet.
- `vercel.json` — region and build command only. No scheduled jobs exist.
- Guards that will fail until they are updated, on purpose:
  - `src/test/auth-guard.test.ts` lists every route open without a session.
  - `src/test/data-access.test.ts` lists every module that may query the
    database.
  - `src/test/tenant-isolation.db.test.ts` needs an owner for each new table
    (`ownedThrough`) and a probe for each function in those modules.

## Facts checked for this plan (2026-12-26)

- **Vercel calls Cron Jobs a legacy feature and recommends Schedules.** Use
  `schedules` in `vercel.json`, not `crons` as the roadmap says. It accepts a
  time zone. ([migration](https://vercel.com/docs/schedules/migrate-from-cron-jobs))
- A schedule that calls a path sends `Authorization: Bearer <CRON_SECRET>` and
  does not retry a failed run.
  ([handling runs](https://vercel.com/docs/schedules/handle-runs))
- Vercel's Cron Jobs guide warns that a run can be missed or arrive twice. Plan
  for the same with Schedules.
  ([managing cron jobs](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs))
- Resend remembers an idempotency key for 24 hours. The same key with different
  content returns 409 `invalid_idempotent_request`.
  ([idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys))
- Resend allows 10 requests a second per team, and 100 emails a day on Free.
  ([limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits))
- In the installed `resend` 6.34.1, an error without an HTTP answer has
  `statusCode: null`. That separates "refused" from "we don't know".

### Law and mailbox rules

Research, not legal advice.

- A factual payment reminder is generally not advertising under German law, so
  it needs no advertising consent. Adding promotion, a review request or a
  survey can change that. The source is a law firm's blog, not a court text:
  [ratgeberrecht.eu](https://www.ratgeberrecht.eu/aktuell/zahlungserinnerung-per-e-mail-erlaubt/).
- Gmail requires one-click unsubscribe for marketing mail, not for
  transactional mail:
  [Gmail sender FAQ](https://support.google.com/mail/answer/14229414?hl=en).
- So the reminder carries no advertising, not even a "try Payably" line.

## Design

### Rules per organization

One column on `business_profile`:

- `reminder_days integer[] not null default '{}'` — days from the due date:
  `-3` is three days before, `0` the day itself, `7` a week after. Empty means
  off.

No rules table: a rule is only a number, and it is always read with the
business. An organization without a profile has no reminders. The allowed
values live in the settings schema (Zod), as with the other profile fields.

One column on `invoice`:

- `reminders_paused boolean not null default false`

### Which reminder is due

A pure function, `reminderDue({ dueDate, sentOn, days, today })`, returns the
rule to send today, or `undefined`. All dates are calendar days in the
business's time zone. A rule's day is the due date plus its number.

- The rule's day has come, and was at most 2 days ago. This catches up after a
  missed run. It also means that turning reminders on does not email every
  client with an old overdue invoice.
- The rule's day is after the day the invoice was sent, so a client never gets
  the invoice and a reminder on the same day.
- If more than one rule fits, take the latest only. If that one has already
  gone out, send nothing; never fall back to an earlier rule.

### Sent-reminders table

`invoice_reminder`, owned through `invoice` (cascade on delete):

- `id`, `created_at`, `updated_at`
- `invoice_id`
- `days` — the rule it was sent for
- `status` — `sending`, `sent`, `failed` or `unknown`
- `sent_to`
- `unique (invoice_id, days)` — this is what makes "once each" true

The job claims a reminder before it sends:

1. Insert the row as `sending`, only if the invoice is still `sent`, has a
   balance and is not paused. On a conflict, take the row over only when it is
   `failed`. No row returned means someone else has it: skip.
2. Send, with the idempotency key `invoice-reminder/<row id>`.
3. Save the result:
   - **Accepted**: `sent`, plus the timeline event, in one transaction.
   - **Refused** (an HTTP error): `failed`. Nothing went out, so the next daily
     run may try again while the rule is still due.
   - **No answer**: try once more at once with the same key, which is safe
     within 24 hours. Still no answer: `unknown`, and never retried.
   - **409 `invalid_idempotent_request`**: the first attempt was accepted.
     Treat it as `sent`.
4. A row still `sending` after an hour means the run died. The next run sets it
   to `unknown` and logs an error, which opens a Sentry issue.

When it is unclear whether an email went out, this design sends none. A missed
reminder is better than a client reminded twice.

### Daily job

- `src/app/api/cron/reminders/route.ts`, `GET`, `maxDuration = 300`.
- It answers 401 unless `CRON_SECRET` is set and the header matches.
- When `emailEnabled` is false it does nothing and claims nothing. Otherwise
  reminders would be marked while no email can go out.
- It loads the candidates in one query across all businesses: status `sent`, a
  balance above 0, not paused, reminder days not empty, a due date within the
  range of the rules. `reminderDue` then decides for each.
- It sends one at a time, stops after 50, and stops when Resend answers 429.
  What is left is picked up the next day by the catch-up rule.
- It logs one summary: due, sent, failed, unknown, left over. Log invoice ids
  only, never addresses or names (see `src/lib/sentry-privacy.ts`).
- The work is in a plain function that the route calls, so the pg-boss worker
  in Phase 6 can call the same function.

### Email

`src/emails/payment-reminder.tsx`, on `ActionEmail`:

- Subject before and on the day: `Reminder: invoice INV-0001 from Acme is due Jan 15, 2027`.
  After it: `Invoice INV-0001 from Acme is overdue`.
- The text names the balance, not the total, and says when part is already
  paid.
- One button, "View invoice", to the public page.
- Footer: `Acme sent you this reminder with Payably. Already paid, or have a question? Reply to this email to reach Acme.`
  If the business has no email address there is no reply-to, so leave out the
  last sentence.

### Timeline

- New event type `reminder_sent`, with `data: { to, days }`.
- In words: `Reminder emailed to billing@acme.example (7 days after the due date)`.
- Only sent reminders show. Failures go to the log.

## Scope

**In scope**: the files named in the steps, their tests, one migration per
schema change.

**Out of scope**:

- Stripe, SMS, late fees, formal dunning letters, custom reminder texts.
- Bounce handling through Resend webhooks. Worth its own plan later: today a
  bounced address looks the same as a delivered one.
- pg-boss (Phase 6).

## Steps

### PR 1: Data and rules (no email needed)

1. `src/lib/invoices/reminders.ts`: `reminderDue` and the list of allowed days.
   Unit tests: each rule on its day, one day early, 2 and 3 days late, sent on
   the rule's day, two rules in the window, a month end and a leap day.
2. Schema: `reminder_days`, `reminders_paused`, `invoice_reminder`, and
   `reminder_sent` in `invoiceEventTypes` and its check constraint. Run
   `bun run db:generate`; never number a migration by hand. The changes only
   add, so the running version keeps working while the migration is applied.
3. `src/lib/invoices/reminder-queries.ts`: load candidates, claim, save the
   result, close dead claims. Add it to `data-access.test.ts` and probe it in
   `tenant-isolation.db.test.ts`. Loading candidates and closing dead claims
   read across businesses on purpose; say so in a comment and in the probes.
4. `src/lib/account.ts`: add the reminders to the data export.

**Verify**: `bun run typecheck`, `bun run lint`, `bun run test`,
`bun run test:db` → exit 0. The database tests must show that two claims at the
same time give one winner, that a paid, void or paused invoice can't be
claimed, and that only `failed` rows can be claimed again.

### PR 2: Email, job and screens (hidden while email is off)

1. `sendEmail`: accept an idempotency key, and return `'sent'`, `'refused'` or
   `'unknown'` instead of a boolean. Update its callers (find them with
   `grep -rn "sendEmail(" src`).
2. The email template and its test, next to the others in `src/emails/`.
3. `CRON_SECRET` in `src/env/server.ts`: optional, at least 16 characters. The
   owner adds it to `.env.example`, which agents can't edit.
4. The route. Add it to `publicEntries` in `auth-guard.test.ts`; `CRON_SECRET`
   protects it.
5. `describeEvent` for `reminder_sent`.
6. Settings → Business: a "Payment reminders" group of checkboxes, shown only
   when `emailEnabled` is true. Read `DESIGN.md` first.
7. The invoice page: "Pause reminders" and "Resume reminders", shown for an
   unpaid invoice when the business has reminders on.
8. E2E, through the outbox: turn reminders on, make an invoice due 7 days ago,
   call the route twice, expect one email and one timeline entry. Also: no
   secret and a wrong secret give 401, and a paused invoice sends nothing.

**Verify**: all checks in `AGENTS.md`, plus `bun run test:db` and
`bun run test:e2e` → exit 0.

### PR 3: Turn it on (only when email is live)

1. Owner: add `CRON_SECRET` to Vercel **Production** only.
2. `vercel.json`. Check it against the current Schedules docs first:

   ```json
   "schedules": {
     "payment-reminders": {
       "schedule": "0 9 * * *",
       "timezone": "Europe/Berlin",
       "path": "/api/cron/reminders",
       "requestMethod": "GET"
     }
   }
   ```

3. Privacy policy and terms: Payably emails clients for the business, including
   reminders, and Resend processes their addresses. The owner reads the text
   before the merge. If Phase 4 step 1 already covers Resend, add only the
   reminders.
4. README, ROADMAP Phase 5 and `docs/devops/01-managed.md`: the feature,
   `CRON_SECRET`, and Schedules instead of Cron.

**Verify**: after the deploy, the owner sends an invoice to their own address
with a rule due the next day. One email arrives after 09:00, the timeline shows
it, and no second one comes the day after.

## Done criteria

- [ ] The owner answered the questions, and this plan matches the answers
- [ ] An overdue invoice sends each of its reminders once, and the timeline
      shows them
- [ ] Two runs on the same day send nothing twice (database and E2E test)
- [ ] Paid, void and paused invoices send nothing
- [ ] With email off, the job claims nothing and the settings are hidden
- [ ] The privacy policy and terms describe what is sent
- [ ] All checks in `AGENTS.md` pass

## STOP conditions

Stop and report if:

- Email is not live and the next step is PR 3.
- A change would need `.env.local`, the Neon database or a real email.
- A guard test can only pass by weakening the guard.
- Schedules no longer offers a path target, or its request no longer carries
  `CRON_SECRET`.

## Maintenance notes

- Phase 6 moves the job to pg-boss. Remove the `schedules` entry in the same
  change, or both will run. The claim still prevents double sends.
- When Stripe arrives, a client may be in the middle of paying while the job
  runs. The claim checks the balance just before sending; a reminder can still
  cross with a payment made seconds later.
- The cap of 50 belongs to Resend's Free plan. Raise it when the plan changes.
- An hourly run needs one more check, that it is past 09:00 for the business.
  The rest stays the same.
