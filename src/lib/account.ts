import { db } from '@/db'
import {
  businessProfile,
  client,
  invoice,
  member,
  organization,
  user,
} from '@/db/schema'
import { env } from '@/env/server'
import { del, list } from '@vercel/blob'
import { and, asc, eq, ne, notExists } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

// Everything the user and their business have saved, for the download in
// settings. Leaves out sign-in secrets and the tokens in public links.
export async function exportAccount(userId: string, organizationId: string) {
  const [[account], [business], clients, invoices] = await Promise.all([
    db
      .select({
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, userId)),
    db
      .select()
      .from(businessProfile)
      .where(eq(businessProfile.organizationId, organizationId)),
    db
      .select()
      .from(client)
      .where(eq(client.organizationId, organizationId))
      .orderBy(asc(client.id)),
    db.query.invoice.findMany({
      where: eq(invoice.organizationId, organizationId),
      columns: { publicToken: false },
      orderBy: asc(invoice.id),
      with: {
        lines: { orderBy: (line) => asc(line.position) },
        payments: { orderBy: (payment) => asc(payment.id) },
        events: { orderBy: (event) => asc(event.id) },
        reminders: { orderBy: (reminder) => asc(reminder.id) },
      },
    }),
  ])
  return {
    exportedAt: new Date(),
    units: {
      amounts: 'minor units of the currency: 1050 is 10.50 EUR, or 1050 JPY',
      quantity: 'thousandths: 1500 is 1.5',
      rates: 'hundredths of a percent: 1900 is 19%',
    },
    account,
    business: business ?? null,
    clients,
    invoices,
  }
}

// Deletes the businesses only this user belongs to, with everything they
// own, before the user's account goes. One shared with others stays theirs.
export async function deleteOwnBusinesses(userId: string) {
  const other = alias(member, 'other')
  const businesses = await db
    .select({ id: member.organizationId })
    .from(member)
    .where(
      and(
        eq(member.userId, userId),
        notExists(
          db
            .select({ id: other.id })
            .from(other)
            .where(
              and(
                eq(other.organizationId, member.organizationId),
                ne(other.userId, userId),
              ),
            ),
        ),
      ),
    )

  for (const { id } of businesses) {
    // Files first: if that fails, the business is still there to try again.
    if (env.BLOB_READ_WRITE_TOKEN) await deleteLogos(id)
    await db.delete(organization).where(eq(organization.id, id))
  }
}

// Every logo the business ever uploaded: replaced ones are kept for the
// invoices already sent with them.
async function deleteLogos(organizationId: string) {
  const { blobs } = await list({ prefix: `logos/${organizationId}/` })
  if (blobs.length > 0) await del(blobs.map((blob) => blob.url))
}
