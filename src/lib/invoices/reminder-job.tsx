import { PaymentReminderEmail } from '@/emails/payment-reminder'
import { addDays, formatDate } from '@/lib/dates'
import { emailEnabled, sendEmail } from '@/lib/email/send'
import { publicInvoiceUrl } from '@/lib/invoices/links'
import { getInvoice } from '@/lib/invoices/queries'
import {
  claimReminder,
  closeDeadReminders,
  listReminderCandidates,
  saveReminderResult,
} from '@/lib/invoices/reminder-queries'
import { reminderDue } from '@/lib/invoices/reminders'
import { log } from '@/lib/logger'
import { formatMoney } from '@/lib/money'

// Leaves some of the day's emails to clients for new invoices (see
// emailLimits), which a run would otherwise use up.
const MAX_PER_RUN = 50

// Sends every business's reminders that are due, once each however often it
// runs. Returns how it went, or undefined when email is off: then it claims
// nothing, so no reminder is marked while none can go out. Logs invoice IDs
// only, never names or addresses.
export async function sendDueReminders(now = new Date()) {
  if (!emailEnabled) {
    log.info('Payment reminders skipped: email is off')
    return undefined
  }

  const dead = await closeDeadReminders(now)
  if (dead.length > 0) {
    log.error('Payment reminders may not have gone out', {
      invoiceIds: dead.map((reminder) => reminder.invoiceId),
      error: new Error('A reminder run died before it saved its results'),
    })
  }

  const due = (await listReminderCandidates(now))
    .flatMap((candidate) => {
      const rule = reminderDue(candidate)
      return rule === undefined
        ? []
        : [{ ...candidate, rule, day: addDays(candidate.dueDate, rule) }]
    })
    // The ones left over from earlier days first: they have the least time.
    .toSorted((a, b) => a.day.localeCompare(b.day))

  const summary = {
    due: due.length,
    sent: 0,
    failed: 0,
    unknown: 0,
    // Picked up by the next run, while they're still due.
    leftOver: 0,
  }
  let claimed = 0
  for (const [index, reminder] of due.entries()) {
    if (claimed === MAX_PER_RUN) {
      summary.leftOver = due.length - index
      break
    }
    const { organizationId, invoiceId, rule: days, to } = reminder
    const id = await claimReminder(organizationId, invoiceId, { days, to })
    if (!id) {
      // An earlier run sent it, or it was paid or paused since the list was
      // read, so it isn't due after all.
      summary.due--
      continue
    }
    claimed++
    const result = await emailReminder(id, reminder)
    if (result === 'sent' || result === 'unknown') {
      await saveReminderResult(organizationId, id, result)
      summary[result]++
      continue
    }
    await saveReminderResult(organizationId, id, 'failed')
    summary.failed++
    if (result === 'rate_limited') {
      summary.leftOver = due.length - index - 1
      break
    }
  }
  log.info('Payment reminders sent', summary)
  return summary
}

async function emailReminder(
  id: string,
  {
    organizationId,
    invoiceId,
    to,
    dueDate,
    today,
  }: Awaited<ReturnType<typeof listReminderCandidates>>[number],
) {
  // Read after the claim, so the balance is the latest.
  const invoice = (await getInvoice(organizationId, invoiceId))!
  const { number, currency, total, amountPaid } = invoice
  // Sent invoices always have their business, number and link.
  const business = invoice.businessDetails!
  const overdue = today > dueDate
  const dueOn = formatDate(dueDate)
  const email = {
    to,
    sentAs: { type: 'reminder' } as const,
    subject: overdue
      ? `Invoice ${number} from ${business.name} is overdue`
      : `Reminder: invoice ${number} from ${business.name} is due ${dueOn}`,
    replyTo: business.email ?? undefined,
    idempotencyKey: `invoice-reminder/${id}`,
    react: (
      <PaymentReminderEmail
        businessName={business.name}
        number={number!}
        balance={formatMoney(total - amountPaid, currency)}
        amountPaid={
          amountPaid > 0 ? formatMoney(amountPaid, currency) : undefined
        }
        dueDate={dueOn}
        overdue={overdue}
        canReply={business.email !== null}
        url={publicInvoiceUrl(invoice.publicToken!)}
      />
    ),
  }
  const result = await sendEmail(email)
  if (result !== 'unknown') return result
  // Safe to try again at once: the key stops a second copy.
  const retried = await sendEmail(email)
  // A limit says nothing about the first try, which may have gone out.
  return retried === 'rate_limited' ? 'unknown' : retried
}
