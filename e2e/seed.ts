import { db } from '@/db'
import {
  account,
  dailyCount,
  invoice,
  member,
  payment,
  user,
} from '@/db/schema'
import { createClient } from '@/lib/clients/queries'
import { addDays, today } from '@/lib/dates'
import {
  createInvoice,
  markInvoiceSent,
  recordPayment,
} from '@/lib/invoices/queries'
import { eq, like, sql } from 'drizzle-orm'

// Sets up data for a test straight through the app's own queries, for tests
// about what's shown rather than how it's entered: going through the forms
// takes seconds per invoice. The test server's database (DATABASE_URL, from
// .env.local locally) must be the one the tests run against.

// The business of the user signed up with this email.
export async function businessOf(email: string) {
  const [found] = await db
    .select({ organizationId: member.organizationId })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(user.email, email))
  if (!found) throw new Error(`No business for ${email}`)
  return found.organizationId
}

// Lets every address get its next account email at once, as if a minute had
// passed since the last one.
export async function endEmailWait() {
  await db
    .update(dailyCount)
    .set({ updatedAt: sql`${dailyCount.updatedAt} - interval '2 minutes'` })
    .where(like(dailyCount.key, 'account:%'))
}

// Uses up a daily limit (src/lib/daily-limits.ts), given its key.
export async function useUpLimit(key: string) {
  const count = 1_000_000
  await db
    .insert(dailyCount)
    .values({ key, day: today('UTC'), count })
    .onConflictDoUpdate({
      target: [dailyCount.key, dailyCount.day],
      set: { count },
    })
}

// The secret in a sent invoice's public link.
export async function publicTokenOf(invoiceId: string) {
  const [found] = await db
    .select({ publicToken: invoice.publicToken })
    .from(invoice)
    .where(eq(invoice.id, invoiceId))
  return found.publicToken
}

export async function seedClient(organizationId: string, name: string) {
  return createClient(organizationId, {
    name,
    email: null,
    taxId: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    region: null,
    postalCode: null,
    country: null,
    notes: null,
  })
}

// An invoice with one line of `amount` (minor units), dated today in UTC
// and due 30 days later unless dates are given, sent unless it's a draft.
export async function seedInvoice(
  organizationId: string,
  clientId: string,
  amount: number,
  {
    currency = 'USD',
    issueDate = today(),
    dueDate = addDays(issueDate, 30),
    draft = false,
  }: {
    currency?: string
    issueDate?: string
    dueDate?: string
    draft?: boolean
  } = {},
) {
  const id = await createInvoice(organizationId, {
    clientId,
    currency,
    issueDate,
    dueDate,
    notes: null,
    terms: null,
    lines: [
      {
        description: 'Work',
        quantity: 1000,
        unitPrice: amount,
        taxRate: 0,
        discountRate: 0,
      },
    ],
  })
  if (!id) throw new Error('Invoice was not created')
  if (!draft) await markInvoiceSent(organizationId, id)
  return id
}

// Moves the day an invoice was sent into the past, for tests about what
// happens some time after.
export async function seedSentAt(invoiceId: string, day: string) {
  await db
    .update(invoice)
    .set({ sentAt: new Date(`${day}T12:00:00Z`) })
    .where(eq(invoice.id, invoiceId))
}

// A bank transfer received today in UTC.
export async function seedPayment(
  organizationId: string,
  invoiceId: string,
  amount: number,
) {
  const result = await recordPayment(organizationId, invoiceId, {
    amount,
    receivedOn: today(),
    method: 'bank_transfer',
    reference: null,
  })
  if (!result) throw new Error('Payment was not recorded')
}

// Gives a user a profile photo, as signing in with Google does.
export async function seedUserImage(email: string, image: string) {
  await db.update(user).set({ image }).where(eq(user.email, email))
}

// Turns a user who signed up with a password into one who only signs in
// with Google.
export async function seedGoogleOnly(email: string) {
  const owner = db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
  await db
    .update(account)
    .set({ providerId: 'google', password: null })
    .where(eq(account.userId, owner))
}

// A card payment through Stripe on an invoice that's already paid, as its
// webhook would record it.
export async function seedDuplicateStripePayment(
  invoiceId: string,
  amount: number,
) {
  await db.insert(payment).values({
    invoiceId,
    amount,
    receivedOn: today(),
    method: 'card',
    source: 'stripe',
    stripePaymentIntentId: `pi_${invoiceId}`,
  })
  await db
    .update(invoice)
    .set({ amountPaid: sql`${invoice.amountPaid} + ${amount}` })
    .where(eq(invoice.id, invoiceId))
}
