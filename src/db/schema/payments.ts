import { relations, sql } from 'drizzle-orm'
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

import { id } from './columns'
import { invoice } from './invoices'

// Who recorded a payment: the business by hand, or Stripe's webhook.
export const paymentSources = ['manual', 'stripe'] as const
export type PaymentSource = (typeof paymentSources)[number]

// How a payment reached the business.
export const paymentMethods = [
  'bank_transfer',
  'card',
  'cash',
  'cheque',
  'other',
] as const
export type PaymentMethod = (typeof paymentMethods)[number]

// Money received against a sent invoice, in its currency. The invoice keeps
// the sum (amountPaid), updated in the same transaction, so lists can show
// and add up balances without reading every payment.
export const payment = pgTable(
  'payment',
  {
    id: id(),
    invoiceId: uuid()
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    // Minor units; see src/lib/money.ts.
    amount: bigint({ mode: 'number' }).notNull(),
    // The day it arrived, in the business's calendar.
    receivedOn: date({ mode: 'string' }).notNull(),
    method: text({ enum: paymentMethods }).notNull(),
    source: text({ enum: paymentSources }).notNull().default('manual'),
    // Stripe's ID (pi_...), so one online payment is recorded once.
    stripePaymentIntentId: text().unique(),
    // The business's own note, e.g. a bank reference. Never printed.
    reference: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('payment_invoice_id_idx').on(table.invoiceId),
    check('payment_amount_positive', sql`${table.amount} > 0`),
    check(
      'payment_method_valid',
      sql`${table.method} in ('bank_transfer', 'card', 'cash', 'cheque', 'other')`,
    ),
    check('payment_source_valid', sql`${table.source} in ('manual', 'stripe')`),
    check(
      'payment_intent_when_stripe',
      sql`(${table.source} = 'stripe') = (${table.stripePaymentIntentId} is not null)`,
    ),
  ],
)

// The webhook events already handled. Stripe can deliver one more than once;
// adding its ID in the same transaction as its changes makes a repeat do
// nothing. It holds no business's data, so it belongs to no organization.
export const stripeEvent = pgTable('stripe_event', {
  // Stripe's ID (evt_...).
  id: text().primaryKey(),
  type: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
})

export const paymentRelations = relations(payment, ({ one }) => ({
  invoice: one(invoice, {
    fields: [payment.invoiceId],
    references: [invoice.id],
  }),
}))
