import { db } from '@/db'
import {
  client,
  invoice,
  invoiceCounter,
  payment,
  stripeEvent,
} from '@/db/schema'
import type { SortDirection, SortKey } from '@/lib/invoices/list'
import type { PaymentValues } from '@/lib/invoices/payments'
import { isPublicToken } from '@/lib/invoices/public-token'
import { today as todayIn } from '@/lib/dates'
import type { DisplayStatus } from '@/lib/invoices/status'
import { createClient, createOrganization } from '@/test/organizations'
import { eq } from 'drizzle-orm'
import { setTimeout as sleep } from 'node:timers/promises'
import { describe, expect, it } from 'vitest'

import {
  countInvoicesByStatus,
  createInvoice,
  deleteDraft,
  duplicateInvoice,
  getInvoice,
  getPublicInvoice,
  listInvoiceEvents,
  listInvoices,
  listPayments,
  outstandingTotals,
  markInvoiceSent,
  paidThisMonth,
  recordInvoiceEmailed,
  recordPayment,
  removePayment,
  updateDraft,
  voidInvoice,
  type InvoiceValues,
} from './queries'

// The business's today in these tests.
const TODAY = '2026-10-21'

async function setUp(invoicePrefix?: string) {
  const organizationId = await createOrganization(invoicePrefix)
  const clientId = await createClient(organizationId)
  return { organizationId, clientId }
}

function values(clientId: string): InvoiceValues {
  return {
    clientId,
    currency: 'EUR',
    issueDate: '2026-10-01',
    dueDate: '2026-10-31',
    notes: 'Thanks for your business',
    terms: null,
    lines: [
      // 2 × €100, 10% off, 19% tax: net 180.00, tax 34.20
      {
        description: 'Design',
        quantity: 2000,
        unitPrice: 10000,
        taxRate: 1900,
        discountRate: 1000,
      },
      // 1.5 × €40, no tax: net 60.00
      {
        description: 'Hosting',
        quantity: 1500,
        unitPrice: 4000,
        taxRate: 0,
        discountRate: 0,
      },
    ],
  }
}

// Runs `send` while another transaction holds the business's invoice
// counter, so every send it starts is in flight at once when the counter is
// released, however the connection pool schedules them.
async function whileCounterLocked<T>(
  organizationId: string,
  send: () => Promise<T>,
) {
  await db
    .insert(invoiceCounter)
    .values({ organizationId, lastSequence: 0 })
    .onConflictDoNothing()
  let sent: Promise<T> | undefined
  await db.transaction(async (tx) => {
    await tx
      .select()
      .from(invoiceCounter)
      .where(eq(invoiceCounter.organizationId, organizationId))
      .for('update')
    sent = send()
    await sleep(1000)
  })
  return sent!
}

async function createDraft(organizationId: string, clientId: string) {
  const id = await createInvoice(organizationId, values(clientId))
  if (!id) throw new Error('Draft was not created')
  return id
}

// The total of values(): 180.00 + 34.20 tax + 60.00.
const TOTAL = 27420

const bankTransfer = (
  amount: number,
  receivedOn = '2026-10-15',
): PaymentValues => ({
  amount,
  receivedOn,
  method: 'bank_transfer',
  reference: null,
})

// Records a payment of everything left to pay.
async function payInFull(
  organizationId: string,
  id: string,
  receivedOn = '2026-10-15',
) {
  const found = await getInvoice(organizationId, id)
  if (!found) throw new Error('No such invoice')
  return recordPayment(
    organizationId,
    id,
    bankTransfer(found.total - found.amountPaid, receivedOn),
  )
}

describe('drafts', () => {
  it('saves the lines in order with their totals', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)

    const saved = await getInvoice(organizationId, id)
    expect(saved).toMatchObject({
      status: 'draft',
      number: null,
      sequence: null,
      currency: 'EUR',
      issueDate: '2026-10-01',
      dueDate: '2026-10-31',
      subtotal: 26000,
      discount: 2000,
      tax: 3420,
      total: 27420,
    })
    expect(saved?.lines.map((line) => line.description)).toEqual([
      'Design',
      'Hosting',
    ])
    expect(saved?.lines[0]).toMatchObject({
      position: 0,
      quantity: 2000,
      unitPrice: 10000,
      taxRate: 1900,
      discountRate: 1000,
    })
  })

  it('replaces the lines and totals when updated', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)

    const updated = await updateDraft(organizationId, id, {
      ...values(clientId),
      lines: [
        {
          description: 'Consulting',
          quantity: 1000,
          unitPrice: 5000,
          taxRate: 0,
          discountRate: 0,
        },
      ],
    })

    expect(updated).toBe(true)
    const saved = await getInvoice(organizationId, id)
    expect(saved?.lines.map((line) => line.description)).toEqual(['Consulting'])
    expect(saved).toMatchObject({ subtotal: 5000, tax: 0, total: 5000 })
  })

  it('can have no lines yet', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createInvoice(organizationId, {
      ...values(clientId),
      lines: [],
    })

    const saved = await getInvoice(organizationId, id!)
    expect(saved).toMatchObject({ lines: [], total: 0 })
  })

  it('can be deleted', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)

    expect(await deleteDraft(organizationId, id)).toBe(true)
    expect(await getInvoice(organizationId, id)).toBeUndefined()
  })
})

describe('listInvoices', () => {
  it('lists the business’s invoices, newest first, with their clients', async () => {
    const { organizationId, clientId } = await setUp()
    const older = await createDraft(organizationId, clientId)
    const newer = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, older)

    expect(await listInvoices(organizationId, TODAY)).toEqual([
      expect.objectContaining({
        id: newer,
        number: null,
        status: 'draft',
        clientName: 'Test client',
        total: 27420,
      }),
      expect.objectContaining({
        id: older,
        number: 'INV-0001',
        status: 'sent',
      }),
    ])
  })

  // One invoice in each status, across two clients:
  //   INV-0001 Ada,     sent, due Oct 31  €100
  //   INV-0002 Babbage, sent, due Oct 10  €300 (overdue on TODAY)
  //   INV-0003 Ada,     paid              €50
  //   INV-0004 Babbage, void              €200
  //   draft    Babbage                    €400
  async function oneOfEach() {
    const organizationId = await createOrganization()
    const [ada, babbage] = await db
      .insert(client)
      .values([
        { organizationId, name: 'ada Analytics' },
        { organizationId, name: 'Babbage & Co' },
      ])
      .returning({ id: client.id })
    const create = async (
      clientId: string,
      euros: number,
      dueDate = '2026-10-31',
    ) => {
      const id = await createInvoice(organizationId, {
        ...values(clientId),
        dueDate,
        lines: [
          {
            description: 'Work',
            quantity: 1000,
            unitPrice: euros * 100,
            taxRate: 0,
            discountRate: 0,
          },
        ],
      })
      return id!
    }
    const send = async (id: string) => {
      await markInvoiceSent(organizationId, id)
      return id
    }

    const sent = await send(await create(ada.id, 100))
    const overdue = await send(await create(babbage.id, 300, '2026-10-10'))
    const paid = await send(await create(ada.id, 50))
    await payInFull(organizationId, paid)
    const voided = await send(await create(babbage.id, 200))
    await voidInvoice(organizationId, voided)
    const draft = await create(babbage.id, 400)
    return { organizationId, sent, overdue, paid, voided, draft }
  }

  const ids = (rows: { id: string }[]) => rows.map((row) => row.id)

  it('filters by status, working out overdue from the business’s today', async () => {
    const all = await oneOfEach()
    const list = (status: DisplayStatus, today = TODAY) =>
      listInvoices(all.organizationId, today, { statuses: [status] }).then(ids)

    expect(await list('draft')).toEqual([all.draft])
    expect(await list('sent')).toEqual([all.sent])
    expect(await list('overdue')).toEqual([all.overdue])
    expect(await list('paid')).toEqual([all.paid])
    expect(await list('void')).toEqual([all.voided])
    // Before its due date, the overdue one was just sent.
    expect(await list('sent', '2026-10-05')).toEqual([all.overdue, all.sent])
    expect(await list('overdue', '2026-10-05')).toEqual([])
  })

  it('lists a page at a time', async () => {
    const all = await oneOfEach()
    const page = (offset: number) =>
      listInvoices(all.organizationId, TODAY, {
        sort: 'number',
        dir: 'asc',
        limit: 2,
        offset,
      }).then(ids)

    expect(await page(0)).toEqual([all.sent, all.overdue])
    expect(await page(2)).toEqual([all.paid, all.voided])
    expect(await page(4)).toEqual([all.draft])
    expect(await page(6)).toEqual([])
  })

  it('filters by several statuses at once', async () => {
    const all = await oneOfEach()
    expect(
      await listInvoices(all.organizationId, TODAY, {
        statuses: ['draft', 'sent', 'overdue'],
      }).then(ids),
    ).toEqual([all.draft, all.overdue, all.sent])
  })

  it('searches numbers and client names, ignoring case', async () => {
    const all = await oneOfEach()
    const search = (term: string) =>
      listInvoices(all.organizationId, TODAY, { search: term }).then(ids)

    expect(await search('BABBAGE')).toEqual([
      all.draft,
      all.voided,
      all.overdue,
    ])
    expect(await search('inv-0003')).toEqual([all.paid])
    expect(await search('Ada a')).toEqual([all.paid, all.sent])
    // Wildcards are matched literally.
    expect(await search('%')).toEqual([])
    expect(await search('INV_0001')).toEqual([])
  })

  it('combines search and status', async () => {
    const all = await oneOfEach()
    expect(
      await listInvoices(all.organizationId, TODAY, {
        search: 'babbage',
        statuses: ['overdue'],
      }).then(ids),
    ).toEqual([all.overdue])
  })

  it('sorts by each column, both ways', async () => {
    const all = await oneOfEach()
    const sorted = (sort: SortKey, dir: SortDirection) =>
      listInvoices(all.organizationId, TODAY, { sort, dir }).then(ids)

    // Drafts have no number, so they come last either way.
    expect(await sorted('number', 'asc')).toEqual([
      all.sent,
      all.overdue,
      all.paid,
      all.voided,
      all.draft,
    ])
    expect(await sorted('number', 'desc')).toEqual([
      all.voided,
      all.paid,
      all.overdue,
      all.sent,
      all.draft,
    ])
    // Ignoring case: "ada Analytics" before "Babbage & Co", newest first
    // within each.
    expect(await sorted('client', 'asc')).toEqual([
      all.paid,
      all.sent,
      all.draft,
      all.voided,
      all.overdue,
    ])
    expect(await sorted('total', 'desc')).toEqual([
      all.draft,
      all.overdue,
      all.voided,
      all.sent,
      all.paid,
    ])
    // Drafts aren't due yet, so they come last either way.
    expect(await sorted('due', 'asc')).toEqual([
      all.overdue,
      all.voided,
      all.paid,
      all.sent,
      all.draft,
    ])
    expect(await sorted('due', 'desc')).toEqual([
      all.voided,
      all.paid,
      all.sent,
      all.overdue,
      all.draft,
    ])
  })

  it('adds up what’s owed and overdue in each currency', async () => {
    const all = await oneOfEach()
    // The sent and overdue invoices; not the paid, void or draft ones.
    expect(await outstandingTotals(all.organizationId, TODAY)).toEqual([
      { currency: 'EUR', outstanding: 40000, overdue: 30000 },
    ])

    const usd = await createInvoice(all.organizationId, {
      ...values(await createClient(all.organizationId)),
      currency: 'USD',
    })
    await markInvoiceSent(all.organizationId, usd!)
    expect(await outstandingTotals(all.organizationId, TODAY)).toEqual([
      { currency: 'EUR', outstanding: 40000, overdue: 30000 },
      { currency: 'USD', outstanding: 27420, overdue: 0 },
    ])
    expect(await outstandingTotals(all.organizationId, '2026-10-05')).toEqual([
      { currency: 'EUR', outstanding: 40000, overdue: 0 },
      { currency: 'USD', outstanding: 27420, overdue: 0 },
    ])
  })

  it('counts only what’s left of partly paid invoices', async () => {
    const all = await oneOfEach()
    await recordPayment(all.organizationId, all.sent, bankTransfer(2500))
    await recordPayment(all.organizationId, all.overdue, bankTransfer(10000))

    expect(await outstandingTotals(all.organizationId, TODAY)).toEqual([
      { currency: 'EUR', outstanding: 27500, overdue: 20000 },
    ])
    // Late matters more than part paid.
    expect(await countInvoicesByStatus(all.organizationId, TODAY)).toEqual({
      draft: 1,
      partially_paid: 1,
      overdue: 1,
      paid: 1,
      void: 1,
    })
    expect(
      await listInvoices(all.organizationId, TODAY, {
        statuses: ['partially_paid'],
      }).then(ids),
    ).toEqual([all.sent])
  })

  it('counts the matching invoices in each status', async () => {
    const all = await oneOfEach()

    expect(await countInvoicesByStatus(all.organizationId, TODAY)).toEqual({
      draft: 1,
      sent: 1,
      overdue: 1,
      paid: 1,
      void: 1,
    })
    expect(
      await countInvoicesByStatus(all.organizationId, TODAY, 'babbage'),
    ).toEqual({ draft: 1, overdue: 1, void: 1 })
  })
})

describe('numbering', () => {
  it('numbers invoices per business when they are sent', async () => {
    const a = await setUp('ACME')
    const b = await setUp()
    const a1 = await createDraft(a.organizationId, a.clientId)
    const a2 = await createDraft(a.organizationId, a.clientId)
    const b1 = await createDraft(b.organizationId, b.clientId)

    // Sent order decides the number, not creation order.
    expect(await markInvoiceSent(a.organizationId, a2)).toBe('ACME-0001')
    expect(await markInvoiceSent(b.organizationId, b1)).toBe('INV-0001')
    expect(await markInvoiceSent(a.organizationId, a1)).toBe('ACME-0002')

    expect(await getInvoice(a.organizationId, a1)).toMatchObject({
      status: 'sent',
      sequence: 2,
      number: 'ACME-0002',
    })
  })

  it('leaves no gaps when drafts are deleted', async () => {
    const { organizationId, clientId } = await setUp()
    const deleted = await createDraft(organizationId, clientId)
    const kept = await createDraft(organizationId, clientId)
    await deleteDraft(organizationId, deleted)

    expect(await markInvoiceSent(organizationId, kept)).toBe('INV-0001')
  })

  it('hands out each number once when invoices are sent at the same time', async () => {
    const { organizationId, clientId } = await setUp()
    const ids = await Promise.all(
      Array.from({ length: 8 }, () => createDraft(organizationId, clientId)),
    )

    const numbers = await whileCounterLocked(organizationId, () =>
      Promise.all(ids.map((id) => markInvoiceSent(organizationId, id))),
    )

    expect(numbers.toSorted()).toEqual(
      Array.from({ length: 8 }, (_, i) => `INV-000${i + 1}`),
    )
  })

  it('numbers an invoice sent twice at the same time once', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)

    const results = await whileCounterLocked(organizationId, () =>
      Promise.all([
        markInvoiceSent(organizationId, id),
        markInvoiceSent(organizationId, id),
      ]),
    )

    expect(results.toSorted()).toEqual(['INV-0001', undefined])
    const next = await createDraft(organizationId, clientId)
    expect(await markInvoiceSent(organizationId, next)).toBe('INV-0002')
  })

  it('keeps sent invoices as they are', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)

    expect(await updateDraft(organizationId, id, values(clientId))).toBe(false)
    expect(await deleteDraft(organizationId, id)).toBe(false)
    expect(await markInvoiceSent(organizationId, id)).toBeUndefined()
    expect(await getInvoice(organizationId, id)).toMatchObject({
      number: 'INV-0001',
    })
  })

  it('never lets a sent invoice return to draft', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)

    await expect(
      db.update(invoice).set({ status: 'draft' }).where(eq(invoice.id, id)),
    ).rejects.toThrow()
  })
})

describe('sending', () => {
  it('copies the business and client details as they are', async () => {
    const { organizationId, clientId } = await setUp('ACME')
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)

    // Later edits to the client don't change what was sent.
    await db
      .update(client)
      .set({ name: 'Renamed client', city: 'Berlin' })
      .where(eq(client.id, clientId))

    const sent = await getInvoice(organizationId, id)
    expect(sent?.sentAt).toBeInstanceOf(Date)
    expect(isPublicToken(sent?.publicToken ?? '')).toBe(true)
    expect((await getPublicInvoice(sent!.publicToken!))?.id).toBe(id)
    expect(sent?.clientDetails).toEqual({
      name: 'Test client',
      email: null,
      taxId: null,
      addressLine1: null,
      addressLine2: null,
      city: null,
      region: null,
      postalCode: null,
      country: null,
    })
    expect(sent?.businessDetails).toMatchObject({
      name: 'Test business',
      logoUrl: null,
    })
    const [listed] = await listInvoices(organizationId, TODAY)
    expect(listed.clientName).toBe('Test client')
  })

  it('uses the organization’s name when it has no business profile', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)

    expect((await getInvoice(organizationId, id))?.businessDetails).toEqual(
      expect.objectContaining({ name: 'Test business', email: null }),
    )
  })

  it('refuses a draft with nothing to pay', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createInvoice(organizationId, {
      ...values(clientId),
      lines: [{ ...values(clientId).lines[0], unitPrice: 0 }],
    })

    expect(await markInvoiceSent(organizationId, id!)).toBeUndefined()
    expect(await getInvoice(organizationId, id!)).toMatchObject({
      status: 'draft',
    })
  })

  it('refuses a draft with no lines', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createInvoice(organizationId, {
      ...values(clientId),
      lines: [],
    })

    expect(await markInvoiceSent(organizationId, id!)).toBeUndefined()
    expect(await getInvoice(organizationId, id!)).toMatchObject({
      status: 'draft',
      number: null,
    })
  })
})

describe('payment and voiding', () => {
  async function sentInvoice() {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)
    return { organizationId, id }
  }

  it('records payments until nothing is left, then marks it paid', async () => {
    const { organizationId, id } = await sentInvoice()

    expect(await recordPayment(organizationId, id, bankTransfer(10000))).toBe(
      'recorded',
    )
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'sent',
      amountPaid: 10000,
      paidOn: null,
    })

    // Entered late, but it arrived before the first one.
    expect(
      await recordPayment(organizationId, id, {
        ...bankTransfer(TOTAL - 10000, '2026-10-12'),
        method: 'cash',
        reference: 'Envelope',
      }),
    ).toBe('paid')
    // Paid on the day the last of it arrived.
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'paid',
      amountPaid: TOTAL,
      paidOn: '2026-10-15',
    })
    expect(await listPayments(organizationId, id)).toEqual([
      expect.objectContaining({
        amount: TOTAL - 10000,
        receivedOn: '2026-10-12',
        method: 'cash',
        reference: 'Envelope',
      }),
      expect.objectContaining({
        amount: 10000,
        receivedOn: '2026-10-15',
        method: 'bank_transfer',
        reference: null,
      }),
    ])

    // Nothing is left to pay.
    expect(
      await recordPayment(organizationId, id, bankTransfer(1)),
    ).toBeUndefined()
  })

  it('refuses a payment of more than is left', async () => {
    const { organizationId, id } = await sentInvoice()
    await recordPayment(organizationId, id, bankTransfer(TOTAL - 100))

    expect(await recordPayment(organizationId, id, bankTransfer(101))).toBe(
      'too_much',
    )
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'sent',
      amountPaid: TOTAL - 100,
    })
    expect(await listPayments(organizationId, id)).toHaveLength(1)
  })

  it('adds up payments made at the same time', async () => {
    const { organizationId, id } = await sentInvoice()

    const results = await Promise.all([
      recordPayment(organizationId, id, bankTransfer(TOTAL - 100)),
      recordPayment(organizationId, id, bankTransfer(TOTAL - 100)),
    ])

    // One fits; the other would be more than is left.
    expect(results.toSorted()).toEqual(['recorded', 'too_much'])
    expect((await getInvoice(organizationId, id))?.amountPaid).toBe(TOTAL - 100)
  })

  it('removes a payment, so a paid invoice is awaiting payment again', async () => {
    const { organizationId, id } = await sentInvoice()
    await recordPayment(organizationId, id, bankTransfer(10000))
    await payInFull(organizationId, id)
    const [first] = await listPayments(organizationId, id)

    expect(await removePayment(organizationId, first.id)).toBe(true)
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'sent',
      amountPaid: TOTAL - 10000,
      paidOn: null,
    })
    expect(await listPayments(organizationId, id)).toHaveLength(1)
    // Already removed.
    expect(await removePayment(organizationId, first.id)).toBe(false)
  })

  // A paid invoice with an online payment on top, as the webhook would
  // record it: the total again, two days later.
  async function overpaidInvoice() {
    const { organizationId, id } = await sentInvoice()
    await payInFull(organizationId, id)
    const [manual] = await listPayments(organizationId, id)
    const [stripe] = await db
      .insert(payment)
      .values({
        ...bankTransfer(TOTAL, '2026-10-17'),
        method: 'card',
        source: 'stripe',
        stripePaymentIntentId: `pi_${id}`,
        invoiceId: id,
      })
      .returning({ id: payment.id })
    await db
      .update(invoice)
      .set({ amountPaid: TOTAL * 2, paidOn: '2026-10-17' })
      .where(eq(invoice.id, id))
    return { organizationId, id, manual, stripe }
  }

  it('stays paid when the duplicate of an online payment is removed', async () => {
    const { organizationId, id, manual, stripe } = await overpaidInvoice()

    expect(await removePayment(organizationId, manual.id)).toBe(true)
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'paid',
      amountPaid: TOTAL,
      paidOn: '2026-10-17',
    })
    expect(await listPayments(organizationId, id)).toEqual([
      expect.objectContaining({ id: stripe.id, source: 'stripe' }),
    ])
  })

  it('never removes an online payment by hand', async () => {
    const { organizationId, id, stripe } = await overpaidInvoice()

    expect(await removePayment(organizationId, stripe.id)).toBe(false)
    expect(await getInvoice(organizationId, id)).toMatchObject({
      status: 'paid',
      amountPaid: TOTAL * 2,
    })
    expect(await listPayments(organizationId, id)).toHaveLength(2)
  })

  it('tells online payments apart and records each once in the database', async () => {
    const { id } = await overpaidInvoice()
    const add = (values: Partial<typeof payment.$inferInsert>) =>
      db
        .insert(payment)
        .values({ ...bankTransfer(100), ...values, invoiceId: id })

    // The same payment intent again.
    await expect(
      add({ source: 'stripe', stripePaymentIntentId: `pi_${id}` }),
    ).rejects.toThrow()
    // Only Stripe's payments have an intent, and all of them do.
    await expect(add({ source: 'stripe' })).rejects.toThrow()
    await expect(
      add({ stripePaymentIntentId: `pi_other_${id}` }),
    ).rejects.toThrow()
  })

  it('claims each Stripe event once', async () => {
    const event = {
      id: `evt_${crypto.randomUUID()}`,
      type: 'checkout.session.completed',
    }
    const claim = () =>
      db.insert(stripeEvent).values(event).onConflictDoNothing().returning()
    try {
      expect(await claim()).toHaveLength(1)
      expect(await claim()).toHaveLength(0)
    } finally {
      // It belongs to no organization, so nothing else cleans it up.
      await db.delete(stripeEvent).where(eq(stripeEvent.id, event.id))
    }
  })

  it('voids a sent invoice for good, keeping its number', async () => {
    const { organizationId, id } = await sentInvoice()

    expect(await voidInvoice(organizationId, id)).toBe(true)
    const voided = await getInvoice(organizationId, id)
    expect(voided).toMatchObject({ status: 'void', number: 'INV-0001' })
    expect(voided?.voidedAt).toBeInstanceOf(Date)

    expect(await voidInvoice(organizationId, id)).toBe(false)
    expect(
      await recordPayment(organizationId, id, bankTransfer(100)),
    ).toBeUndefined()
  })

  it('only voids invoices awaiting payment with nothing paid', async () => {
    const { organizationId, id } = await sentInvoice()
    await recordPayment(organizationId, id, bankTransfer(100))
    expect(await voidInvoice(organizationId, id)).toBe(false)
    await payInFull(organizationId, id)
    expect(await voidInvoice(organizationId, id)).toBe(false)

    const other = await setUp()
    const draftId = await createDraft(other.organizationId, other.clientId)
    expect(await voidInvoice(other.organizationId, draftId)).toBe(false)
    expect(
      await recordPayment(other.organizationId, draftId, bankTransfer(100)),
    ).toBeUndefined()
  })

  it('keeps each status’s dates consistent in the database', async () => {
    const { id } = await sentInvoice()

    await expect(
      db.update(invoice).set({ status: 'paid' }).where(eq(invoice.id, id)),
    ).rejects.toThrow()
    await expect(
      db
        .update(invoice)
        .set({ paidOn: '2026-10-15' })
        .where(eq(invoice.id, id)),
    ).rejects.toThrow()
    await expect(
      db.update(invoice).set({ clientDetails: null }).where(eq(invoice.id, id)),
    ).rejects.toThrow()
  })

  it('keeps what’s paid within the total in the database', async () => {
    const { id } = await sentInvoice()
    const set = (values: Partial<typeof invoice.$inferInsert>) =>
      db.update(invoice).set(values).where(eq(invoice.id, id))

    // Paid in full is paid, not sent.
    await expect(set({ amountPaid: TOTAL })).rejects.toThrow()
    await expect(set({ amountPaid: TOTAL + 1 })).rejects.toThrow()
    await expect(set({ amountPaid: -1 })).rejects.toThrow()
    await expect(
      set({ status: 'paid', paidOn: '2026-10-15', amountPaid: 100 }),
    ).rejects.toThrow()
    await expect(
      db.insert(payment).values({ ...bankTransfer(0), invoiceId: id }),
    ).rejects.toThrow()
  })
})

describe('paidThisMonth', () => {
  // Sent invoices of 274.20 in each currency, for one business.
  async function sentIn(...currencies: string[]) {
    const { organizationId, clientId } = await setUp()
    const sent: Record<string, string> = {}
    for (const currency of currencies) {
      const id = await createInvoice(organizationId, {
        ...values(clientId),
        currency,
      })
      await markInvoiceSent(organizationId, id!)
      sent[currency] = id!
    }
    return { organizationId, sent }
  }

  it('adds up the month�s payments in each currency, part ones too', async () => {
    const { organizationId, sent } = await sentIn('EUR', 'JPY', 'USD')
    await recordPayment(organizationId, sent.EUR, bankTransfer(2500))
    await recordPayment(organizationId, sent.EUR, bankTransfer(24920))
    await recordPayment(organizationId, sent.JPY, bankTransfer(500))
    // Last month's doesn't count.
    await recordPayment(
      organizationId,
      sent.USD,
      bankTransfer(1000, '2026-09-30'),
    )

    expect(await paidThisMonth(organizationId, TODAY)).toEqual([
      { currency: 'EUR', paid: 27420 },
      { currency: 'JPY', paid: 500 },
    ])
    expect(await paidThisMonth(organizationId, '2026-09-30')).toEqual([
      { currency: 'USD', paid: 1000 },
    ])
  })

  it('starts the month at midnight where the business is', async () => {
    const { organizationId, sent } = await sentIn('EUR')
    await recordPayment(
      organizationId,
      sent.EUR,
      bankTransfer(1000, '2026-10-31'),
    )
    await recordPayment(
      organizationId,
      sent.EUR,
      bankTransfer(200, '2026-11-01'),
    )
    // Noon UTC on Oct 31 is already Nov 1 in Kiritimati (UTC+14), so only
    // November's payment counts there, and only October's in UTC.
    const moment = new Date('2026-10-31T12:00:00Z')
    expect(
      await paidThisMonth(
        organizationId,
        todayIn('Pacific/Kiritimati', moment),
      ),
    ).toEqual([{ currency: 'EUR', paid: 200 }])
    expect(await paidThisMonth(organizationId, todayIn('UTC', moment))).toEqual(
      [{ currency: 'EUR', paid: 1000 }],
    )
  })

  it('is empty when nothing arrived this month', async () => {
    const { organizationId } = await sentIn('EUR')
    expect(await paidThisMonth(organizationId, TODAY)).toEqual([])
  })
})

describe('activity', () => {
  const logged = (organizationId: string, id: string) =>
    listInvoiceEvents(organizationId, id).then((events) =>
      events.map(({ type, data }) => ({ type, data })),
    )

  it('logs each change to a sent invoice, oldest first', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    expect(await listInvoiceEvents(organizationId, id)).toEqual([])

    await markInvoiceSent(organizationId, id)
    expect(
      await recordInvoiceEmailed(organizationId, id, 'ada@example.com'),
    ).toBe(true)
    await recordPayment(organizationId, id, bankTransfer(10000))
    const [recorded] = await listPayments(organizationId, id)
    await removePayment(organizationId, recorded.id)
    await voidInvoice(organizationId, id)

    expect(await logged(organizationId, id)).toEqual([
      { type: 'sent', data: null },
      { type: 'emailed', data: { to: 'ada@example.com' } },
      {
        type: 'payment_recorded',
        data: { amount: 10000, paidOn: '2026-10-15' },
      },
      {
        type: 'payment_removed',
        data: { amount: 10000, paidOn: '2026-10-15' },
      },
      { type: 'voided', data: null },
    ])
    const [sent] = await listInvoiceEvents(organizationId, id)
    expect(sent.createdAt).toBeInstanceOf(Date)
  })

  it('logs nothing when the change is refused', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)

    // A draft can't be paid, voided or emailed.
    expect(
      await recordPayment(organizationId, id, bankTransfer(100)),
    ).toBeUndefined()
    expect(await voidInvoice(organizationId, id)).toBe(false)
    expect(
      await recordInvoiceEmailed(organizationId, id, 'ada@example.com'),
    ).toBe(false)
    expect(await listInvoiceEvents(organizationId, id)).toEqual([])

    await markInvoiceSent(organizationId, id)
    expect(await markInvoiceSent(organizationId, id)).toBeUndefined()
    expect(
      await recordPayment(organizationId, id, bankTransfer(TOTAL + 1)),
    ).toBe('too_much')
    expect(await logged(organizationId, id)).toEqual([
      { type: 'sent', data: null },
    ])
  })
})

describe('duplicating', () => {
  it('copies an invoice into a new draft with fresh dates', async () => {
    const { organizationId, clientId } = await setUp()
    const id = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, id)
    await payInFull(organizationId, id)

    const copy = await duplicateInvoice(organizationId, id, '2026-11-05')

    expect(copy).toBeDefined()
    expect(copy).not.toBe(id)
    const original = await getInvoice(organizationId, id)
    const draft = await getInvoice(organizationId, copy!)
    // Due 30 days after it's issued, like the original.
    expect(draft).toMatchObject({
      status: 'draft',
      number: null,
      clientId,
      currency: 'EUR',
      issueDate: '2026-11-05',
      dueDate: '2026-12-05',
      notes: 'Thanks for your business',
      total: original!.total,
      amountPaid: 0,
      paidOn: null,
      publicToken: null,
    })
    const lines = (invoice: typeof draft) =>
      invoice!.lines.map((line) => [
        line.position,
        line.description,
        line.quantity,
        line.unitPrice,
        line.taxRate,
        line.discountRate,
      ])
    expect(lines(draft)).toEqual(lines(original))
    // The original is untouched.
    expect(original).toMatchObject({ status: 'paid', number: 'INV-0001' })
  })
})
