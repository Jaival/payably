import { relations, sql } from 'drizzle-orm'
import {
  check,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

import { id, timestamps } from './columns'
import { invoice } from './invoices'

// Where a payment reminder is:
//   sending  claimed by a run, which has not saved the result yet
//   sent     accepted for delivery
//   failed   refused, so nothing went out and a later run may try again
//   unknown  it may have gone out, so it is never tried again
export const reminderStatuses = [
  'sending',
  'sent',
  'failed',
  'unknown',
] as const
export type ReminderStatus = (typeof reminderStatuses)[number]

// A payment reminder for a sent invoice. A run adds the row before it sends
// the email, and there is one per invoice and rule, so each goes out once.
export const invoiceReminder = pgTable(
  'invoice_reminder',
  {
    id: id(),
    invoiceId: uuid()
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    // The rule it was sent for: days from the due date, as in the business
    // profile's reminderDays.
    days: integer().notNull(),
    status: text({ enum: reminderStatuses }).notNull().default('sending'),
    // The client's email address.
    sentTo: text().notNull(),
    ...timestamps,
  },
  (table) => [
    unique('invoice_reminder_invoice_id_days_unique').on(
      table.invoiceId,
      table.days,
    ),
    check(
      'invoice_reminder_status_valid',
      sql`${table.status} in ('sending', 'sent', 'failed', 'unknown')`,
    ),
  ],
)

export const invoiceReminderRelations = relations(
  invoiceReminder,
  ({ one }) => ({
    invoice: one(invoice, {
      fields: [invoiceReminder.invoiceId],
      references: [invoice.id],
    }),
  }),
)
