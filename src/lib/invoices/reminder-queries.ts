import { db } from '@/db'
import {
  businessProfile,
  client,
  invoice,
  invoiceEvent,
  invoiceReminder,
} from '@/db/schema'
import { addDays, today } from '@/lib/dates'
import { allowedReminderDays, CATCH_UP_DAYS } from '@/lib/invoices/reminders'
import {
  and,
  asc,
  between,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  sql,
} from 'drizzle-orm'

// The queries behind the daily reminder job. It runs without a session and
// works for every business at once, so listReminderCandidates and
// closeDeadReminders read across businesses on purpose. Never call those two
// for a signed-in user. The others take the organization, as in queries.ts.

// A run that takes longer than this has died.
const DEAD_AFTER_MS = 60 * 60 * 1000

// An invoice that can still get a reminder: awaiting payment, with something
// left to pay, and not paused.
const canBeReminded = and(
  eq(invoice.status, 'sent'),
  gt(invoice.total, invoice.amountPaid),
  eq(invoice.remindersPaused, false),
)

// Every business's invoices that may be due a reminder, with what reminderDue
// needs to decide, in that business's calendar. Includes ones whose reminder
// has already gone out: claiming it is what tells. Leaves out clients without
// an email address.
export async function listReminderCandidates(now = new Date()) {
  const utcToday = today('UTC', now)
  // Goes to the client's current address, or else the printed one.
  const to = sql<string>`coalesce(${client.email}, ${invoice.clientDetails}->>'email')`
  const rows = await db
    .select({
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
      to,
      dueDate: invoice.dueDate,
      sentAt: invoice.sentAt,
      days: businessProfile.reminderDays,
      timeZone: businessProfile.timeZone,
    })
    .from(invoice)
    .innerJoin(
      businessProfile,
      eq(businessProfile.organizationId, invoice.organizationId),
    )
    .innerJoin(
      client,
      and(
        eq(client.organizationId, invoice.organizationId),
        eq(client.id, invoice.clientId),
      ),
    )
    .where(
      and(
        canBeReminded,
        sql`cardinality(${businessProfile.reminderDays}) > 0`,
        isNotNull(to),
        // Every due date a rule can reach today. The extra day on each side
        // is for businesses where it's already tomorrow, or still yesterday.
        between(
          invoice.dueDate,
          addDays(
            utcToday,
            -Math.max(...allowedReminderDays) - CATCH_UP_DAYS - 1,
          ),
          addDays(utcToday, -Math.min(...allowedReminderDays) + 1),
        ),
      ),
    )
    .orderBy(asc(invoice.dueDate), asc(invoice.id))

  return rows.map(({ sentAt, timeZone, ...row }) => {
    const zone = timeZone ?? undefined
    return {
      ...row,
      // Never null: the database requires it on sent invoices.
      sentOn: today(zone, sentAt!),
      today: today(zone, now),
    }
  })
}

// Claims a reminder before its email is sent, so it goes out once however
// many runs try. Returns its id, or undefined when there is nothing to send:
// another run has it, it already went out (or may have), or the invoice can't
// be reminded any more. Only one that failed can be claimed again.
export async function claimReminder(
  organizationId: string,
  invoiceId: string,
  { days, to }: { days: number; to: string },
) {
  return db.transaction(async (tx) => {
    // Locked, so a payment being recorded right now is seen first.
    const [found] = await tx
      .select({ id: invoice.id })
      .from(invoice)
      .where(
        and(
          eq(invoice.organizationId, organizationId),
          eq(invoice.id, invoiceId),
          canBeReminded,
        ),
      )
      .for('update')
    if (!found) return undefined

    const [claimed] = await tx
      .insert(invoiceReminder)
      .values({ invoiceId, days, sentTo: to })
      .onConflictDoUpdate({
        target: [invoiceReminder.invoiceId, invoiceReminder.days],
        set: { status: 'sending', sentTo: to, updatedAt: new Date() },
        setWhere: eq(invoiceReminder.status, 'failed'),
      })
      .returning({ id: invoiceReminder.id })
    return claimed?.id
  })
}

// Saves how sending a claimed reminder went. A sent one also goes in the
// invoice's activity log. Returns false when there is no such reminder
// waiting for its result.
export async function saveReminderResult(
  organizationId: string,
  id: string,
  status: 'sent' | 'failed' | 'unknown',
) {
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .update(invoiceReminder)
      .set({ status })
      .where(
        and(
          eq(invoiceReminder.id, id),
          eq(invoiceReminder.status, 'sending'),
          inArray(
            invoiceReminder.invoiceId,
            tx
              .select({ id: invoice.id })
              .from(invoice)
              .where(eq(invoice.organizationId, organizationId)),
          ),
        ),
      )
      .returning({
        invoiceId: invoiceReminder.invoiceId,
        days: invoiceReminder.days,
        to: invoiceReminder.sentTo,
      })
    if (!saved) return false
    if (status === 'sent') {
      const { invoiceId, days, to } = saved
      await tx
        .insert(invoiceEvent)
        .values({ invoiceId, type: 'reminder_sent', data: { to, days } })
    }
    return true
  })
}

// Gives up on every business's reminders whose run died before it saved the
// result. Their emails may have gone out, so they are never tried again.
// Returns them for the log.
export async function closeDeadReminders(now = new Date()) {
  return db
    .update(invoiceReminder)
    .set({ status: 'unknown' })
    .where(
      and(
        eq(invoiceReminder.status, 'sending'),
        lt(invoiceReminder.updatedAt, new Date(now.getTime() - DEAD_AFTER_MS)),
      ),
    )
    .returning({
      id: invoiceReminder.id,
      invoiceId: invoiceReminder.invoiceId,
    })
}
