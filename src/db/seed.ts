// Seeds a demo user with an organization and business profile, and sample
// clients and invoices in every status.
// Run with `bun run db:seed`. Safe to run more than once.
import { createClient } from '@/lib/clients/queries'
import type { ClientValues } from '@/lib/clients/schema'
import { addDays, today as todayIn } from '@/lib/dates'
import {
  createInvoice,
  getInvoice,
  listInvoices,
  markInvoiceSent,
  recordPayment,
  voidInvoice,
  type InvoiceValues,
} from '@/lib/invoices/queries'
import type { PaymentValues } from '@/lib/invoices/payments'
import { hashPassword } from 'better-auth/crypto'
import { eq } from 'drizzle-orm'

import { db } from '.'
import { account, businessProfile, member, organization, user } from './schema'

if (process.env.VERCEL_ENV === 'production') {
  throw new Error('Refusing to seed the production database')
}

const demo = {
  name: 'Demo User',
  email: 'demo@payably.dev',
  password: 'demo-password-123',
}

const existing = await db.query.user.findFirst({
  where: eq(user.email, demo.email),
})

if (existing) {
  console.log(`Seed skipped: ${demo.email} already exists`)
} else {
  await db.transaction(async (tx) => {
    const [demoUser] = await tx
      .insert(user)
      .values({ name: demo.name, email: demo.email, emailVerified: true })
      .returning()

    await tx.insert(account).values({
      userId: demoUser.id,
      accountId: demoUser.id,
      providerId: 'credential',
      password: await hashPassword(demo.password),
    })

    const [org] = await tx
      .insert(organization)
      .values({
        name: 'Demo Studio',
        slug: 'demo-studio',
        createdAt: new Date(),
      })
      .returning()

    await tx.insert(member).values({
      organizationId: org.id,
      userId: demoUser.id,
      role: 'owner',
      createdAt: new Date(),
    })

    await tx.insert(businessProfile).values({
      organizationId: org.id,
      name: 'Demo Studio',
      email: demo.email,
      city: 'Berlin',
      country: 'DE',
      defaultCurrency: 'EUR',
    })
  })
  console.log(`Seeded ${demo.email} / ${demo.password}`)
}

const [{ organizationId }] = await db
  .select({ organizationId: member.organizationId })
  .from(member)
  .innerJoin(user, eq(user.id, member.userId))
  .where(eq(user.email, demo.email))
  .limit(1)

const today = todayIn()
const seeded = await listInvoices(organizationId, today, { limit: 1 })
if (seeded.length > 0) {
  console.log('Sample invoices skipped: the demo account already has invoices')
} else {
  await seedInvoices()
  console.log('Seeded 3 clients and 7 invoices')
}

await db.$client.end()

// Goes through the app's own queries, so numbers, totals and statuses follow
// the same rules as invoices made by hand. Dates count from today.
async function seedInvoices() {
  const northwind = await addClient({
    name: 'Northwind Studio',
    email: 'billing@northwind.example',
    city: 'Hamburg',
    country: 'DE',
  })
  const aster = await addClient({
    name: 'Aster & Finch GmbH',
    email: 'accounts@asterfinch.example',
    city: 'Munich',
    country: 'DE',
  })
  const lumen = await addClient({
    name: 'Lumen Labs',
    city: 'Austin',
    country: 'US',
  })

  // Overdue.
  await addSentInvoice({
    clientId: northwind,
    issueDate: addDays(today, -45),
    dueDate: addDays(today, -15),
    line: { description: 'Brand identity', unitPrice: 240000 },
  })

  // Sent.
  await addSentInvoice({
    clientId: aster,
    issueDate: addDays(today, -5),
    dueDate: addDays(today, 25),
    terms: 'Payment within 30 days.',
    line: {
      description: 'Website design (hours)',
      quantity: 40000,
      unitPrice: 8500,
    },
  })

  // Partially paid.
  const partPaid = await addSentInvoice({
    clientId: northwind,
    issueDate: addDays(today, -10),
    dueDate: addDays(today, 20),
    line: { description: 'Monthly retainer', unitPrice: 150000 },
  })
  await pay(
    partPaid,
    {
      amount: 50000,
      receivedOn: addDays(today, -3),
      method: 'bank_transfer',
      reference: null,
    },
    'recorded',
  )

  // Paid.
  const paid = await addSentInvoice({
    clientId: lumen,
    issueDate: addDays(today, -40),
    dueDate: addDays(today, -10),
    line: { description: 'Workshop day', quantity: 2000, unitPrice: 60000 },
  })
  const { total } = (await getInvoice(organizationId, paid))!
  await pay(
    paid,
    {
      amount: total,
      receivedOn: addDays(today, -12),
      method: 'card',
      reference: null,
    },
    'paid',
  )

  // Void.
  const voided = await addSentInvoice({
    clientId: aster,
    issueDate: addDays(today, -20),
    dueDate: addDays(today, 10),
    line: {
      description: 'Consulting (hours)',
      quantity: 3000,
      unitPrice: 12000,
    },
  })
  if (!(await voidInvoice(organizationId, voided))) {
    throw new Error('Seed: could not void an invoice')
  }

  // Overdue, in a second currency.
  await addSentInvoice({
    clientId: lumen,
    currency: 'USD',
    issueDate: addDays(today, -35),
    dueDate: addDays(today, -5),
    line: { description: 'Illustration set', unitPrice: 75000, taxRate: 0 },
  })

  // Draft.
  await addDraft({
    clientId: lumen,
    currency: 'USD',
    issueDate: today,
    dueDate: addDays(today, 30),
    line: { description: 'Logo animation', unitPrice: 90000, taxRate: 0 },
  })
}

function addClient(values: Partial<ClientValues> & { name: string }) {
  return createClient(organizationId, {
    email: null,
    taxId: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    region: null,
    postalCode: null,
    country: null,
    notes: null,
    ...values,
  })
}

type SampleInvoice = Pick<
  InvoiceValues,
  'clientId' | 'issueDate' | 'dueDate'
> & {
  currency?: string
  terms?: string
  line: Pick<InvoiceValues['lines'][number], 'description' | 'unitPrice'> &
    Partial<InvoiceValues['lines'][number]>
}

// One line, in EUR with 19% tax unless given.
async function addDraft({
  line,
  currency = 'EUR',
  terms,
  ...values
}: SampleInvoice) {
  const id = await createInvoice(organizationId, {
    ...values,
    currency,
    notes: null,
    terms: terms ?? null,
    lines: [{ quantity: 1000, taxRate: 1900, discountRate: 0, ...line }],
  })
  if (!id) throw new Error('Seed: could not create an invoice')
  return id
}

async function addSentInvoice(sample: SampleInvoice) {
  const id = await addDraft(sample)
  if (!(await markInvoiceSent(organizationId, id))) {
    throw new Error('Seed: could not send an invoice')
  }
  return id
}

async function pay(
  id: string,
  values: PaymentValues,
  expected: 'paid' | 'recorded',
) {
  const result = await recordPayment(organizationId, id, values)
  if (result !== expected) {
    throw new Error(`Seed: payment was ${result}, expected ${expected}`)
  }
}
