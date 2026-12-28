import { db } from '@/db'
import {
  businessProfile,
  client,
  invoice,
  invoiceReminder,
  type ReminderStatus,
} from '@/db/schema'
import { createClient, createOrganization } from '@/test/organizations'
import { eq } from 'drizzle-orm'
import { setTimeout as sleep } from 'node:timers/promises'
import { describe, expect, it } from 'vitest'

import {
  createInvoice,
  listInvoiceEvents,
  markInvoiceSent,
  recordPayment,
  setRemindersPaused,
  voidInvoice,
} from './queries'
import {
  claimReminder,
  closeDeadReminders,
  listReminderCandidates,
  saveReminderResult,
} from './reminder-queries'

const TOTAL = 10000
const TO = 'client@example.com'
const WEEK_AFTER = { days: 7, to: TO }

// A business that reminds a week after the due date, with one sent invoice.
async function setUp({ dueDate = '2026-10-31', timeZone = 'UTC' } = {}) {
  const organizationId = await createOrganization('REM')
  await db
    .update(businessProfile)
    .set({ reminderDays: [7], timeZone })
    .where(eq(businessProfile.organizationId, organizationId))
  const clientId = await createClient(organizationId)
  await setClientEmail(clientId, TO)
  const invoiceId = await createDraft(organizationId, clientId, dueDate)
  await markInvoiceSent(organizationId, invoiceId)
  return { organizationId, clientId, invoiceId }
}

async function createDraft(
  organizationId: string,
  clientId: string,
  dueDate = '2026-10-31',
) {
  const id = await createInvoice(organizationId, {
    clientId,
    currency: 'EUR',
    issueDate: '2026-10-01',
    dueDate,
    notes: null,
    terms: null,
    lines: [
      {
        description: 'Work',
        quantity: 1000,
        unitPrice: TOTAL,
        taxRate: 0,
        discountRate: 0,
      },
    ],
  })
  return id!
}

const setClientEmail = (clientId: string, email: string | null) =>
  db.update(client).set({ email }).where(eq(client.id, clientId))

const pause = (invoiceId: string) =>
  db
    .update(invoice)
    .set({ remindersPaused: true })
    .where(eq(invoice.id, invoiceId))

const pay = (organizationId: string, invoiceId: string, amount = TOTAL) =>
  recordPayment(organizationId, invoiceId, {
    amount,
    receivedOn: '2026-10-15',
    method: 'cash',
    reference: null,
  })

const remindersOf = (invoiceId: string) =>
  db
    .select()
    .from(invoiceReminder)
    .where(eq(invoiceReminder.invoiceId, invoiceId))

describe('setRemindersPaused', () => {
  it('pauses and resumes an invoice awaiting payment, and no other', async () => {
    const { organizationId, invoiceId } = await setUp()
    const claim = () => claimReminder(organizationId, invoiceId, WEEK_AFTER)

    expect(await setRemindersPaused(organizationId, invoiceId, true)).toBe(true)
    expect(await claim()).toBeUndefined()
    expect(await setRemindersPaused(organizationId, invoiceId, false)).toBe(
      true,
    )
    expect(await claim()).toBeDefined()

    await pay(organizationId, invoiceId)
    expect(await setRemindersPaused(organizationId, invoiceId, true)).toBe(
      false,
    )
  })
})

describe('listReminderCandidates', () => {
  // The query reads every business, so look only at this one's rows: other
  // test files may be running.
  async function candidates(organizationId: string, now: string) {
    const listed = await listReminderCandidates(new Date(now))
    return listed.filter((row) => row.organizationId === organizationId)
  }

  it('gives what the job needs, in the business’s calendar', async () => {
    const { organizationId, invoiceId } = await setUp({
      timeZone: 'Pacific/Auckland',
    })
    await db
      .update(invoice)
      .set({ sentAt: new Date('2026-10-01T12:00:00Z') })
      .where(eq(invoice.id, invoiceId))

    // UTC+13, so it's already the next day there both times.
    expect(await candidates(organizationId, '2026-11-06T12:00:00Z')).toEqual([
      {
        organizationId,
        invoiceId,
        to: TO,
        dueDate: '2026-10-31',
        days: [7],
        sentOn: '2026-10-02',
        today: '2026-11-07',
      },
    ])
  })

  it('leaves out invoices that can’t be reminded', async () => {
    const { organizationId, clientId, invoiceId: open } = await setUp()
    const send = async () => {
      const id = await createDraft(organizationId, clientId)
      await markInvoiceSent(organizationId, id)
      return id
    }
    await createDraft(organizationId, clientId)
    await pay(organizationId, await send())
    await voidInvoice(organizationId, await send())
    await pause(await send())
    const partlyPaid = await send()
    await pay(organizationId, partlyPaid, 1)

    const listed = await candidates(organizationId, '2026-11-07T07:00:00Z')
    expect(listed.map((row) => row.invoiceId)).toEqual([open, partlyPaid])
  })

  it('leaves out businesses with reminders off', async () => {
    const { organizationId } = await setUp()
    await db
      .update(businessProfile)
      .set({ reminderDays: [] })
      .where(eq(businessProfile.organizationId, organizationId))

    expect(await candidates(organizationId, '2026-11-07T07:00:00Z')).toEqual([])
  })

  it('covers every day a rule can reach, and nothing far outside', async () => {
    // Due Oct 31. The first rule is a week before; the last is 30 days
    // after, and can be 2 days late.
    const { organizationId } = await setUp()
    const count = async (day: string) =>
      (await candidates(organizationId, `${day}T07:00:00Z`)).length

    expect(await count('2026-10-22')).toBe(0)
    expect(await count('2026-10-24')).toBe(1)
    expect(await count('2026-12-02')).toBe(1)
    expect(await count('2026-12-04')).toBe(0)
  })

  it('uses the client’s current address, or else the printed one', async () => {
    const { organizationId, clientId } = await setUp()
    const addresses = async () =>
      (await candidates(organizationId, '2026-11-07T07:00:00Z')).map(
        (row) => row.to,
      )

    await setClientEmail(clientId, 'new@example.com')
    expect(await addresses()).toEqual(['new@example.com'])
    await setClientEmail(clientId, null)
    expect(await addresses()).toEqual([TO])
  })

  it('leaves out clients without an address', async () => {
    const { organizationId, clientId, invoiceId } = await setUp()
    await setClientEmail(clientId, null)
    const later = await createDraft(organizationId, clientId)
    await markInvoiceSent(organizationId, later)

    // The first invoice has the address printed on it; the second has none.
    const listed = await candidates(organizationId, '2026-11-07T07:00:00Z')
    expect(listed.map((row) => row.invoiceId)).toEqual([invoiceId])
  })
})

describe('claimReminder', () => {
  it('gives one winner when two runs claim at the same time', async () => {
    const { organizationId, invoiceId } = await setUp()

    // Both claims are waiting for the invoice when its lock is released, so
    // they really overlap, however the connection pool schedules them.
    let claims: Promise<(string | undefined)[]> | undefined
    await db.transaction(async (tx) => {
      await tx
        .select()
        .from(invoice)
        .where(eq(invoice.id, invoiceId))
        .for('update')
      claims = Promise.all([
        claimReminder(organizationId, invoiceId, WEEK_AFTER),
        claimReminder(organizationId, invoiceId, WEEK_AFTER),
      ])
      await sleep(500)
    })

    const won = (await claims!).filter((id) => id !== undefined)
    expect(won).toHaveLength(1)
    expect(await remindersOf(invoiceId)).toMatchObject([
      { id: won[0], days: 7, status: 'sending', sentTo: TO },
    ])
  })

  it('claims each rule of an invoice separately', async () => {
    const { organizationId, invoiceId } = await setUp()
    const first = await claimReminder(organizationId, invoiceId, WEEK_AFTER)
    const second = await claimReminder(organizationId, invoiceId, {
      days: 14,
      to: TO,
    })
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    expect(second).not.toBe(first)
  })

  it('refuses a draft, paid, void or paused invoice', async () => {
    const refused = async (
      change: (organizationId: string, invoiceId: string) => Promise<unknown>,
    ) => {
      const { organizationId, invoiceId } = await setUp()
      await change(organizationId, invoiceId)
      expect(
        await claimReminder(organizationId, invoiceId, WEEK_AFTER),
      ).toBeUndefined()
      expect(await remindersOf(invoiceId)).toEqual([])
    }
    await refused((organizationId, id) => pay(organizationId, id))
    await refused(voidInvoice)
    await refused((_, id) => pause(id))

    const { organizationId, clientId } = await setUp()
    const draftId = await createDraft(organizationId, clientId)
    expect(
      await claimReminder(organizationId, draftId, WEEK_AFTER),
    ).toBeUndefined()
  })

  it('claims a partly paid invoice', async () => {
    const { organizationId, invoiceId } = await setUp()
    await pay(organizationId, invoiceId, 1)
    expect(
      await claimReminder(organizationId, invoiceId, WEEK_AFTER),
    ).toBeDefined()
  })

  it('sees a payment that is being recorded at the same time', async () => {
    const { organizationId, invoiceId } = await setUp()
    let claim: Promise<string | undefined> | undefined
    await db.transaction(async (tx) => {
      await tx
        .update(invoice)
        .set({ status: 'paid', amountPaid: TOTAL, paidOn: '2026-11-07' })
        .where(eq(invoice.id, invoiceId))
      claim = claimReminder(organizationId, invoiceId, WEEK_AFTER)
      await sleep(500)
    })
    expect(await claim).toBeUndefined()
  })

  it('claims again only what failed', async () => {
    const again = { days: 7, to: 'new@example.com' }
    const claimAfter = async (status: ReminderStatus) => {
      const { organizationId, invoiceId } = await setUp()
      const id = await claimReminder(organizationId, invoiceId, WEEK_AFTER)
      if (status !== 'sending') {
        await saveReminderResult(organizationId, id!, status)
      }
      const second = await claimReminder(organizationId, invoiceId, again)
      return { id, second, saved: await remindersOf(invoiceId) }
    }

    for (const status of ['sending', 'sent', 'unknown'] as const) {
      const { second, saved } = await claimAfter(status)
      expect(second).toBeUndefined()
      expect(saved).toMatchObject([{ status, sentTo: TO }])
    }

    // The same row, so the email keeps its idempotency key.
    const { id, second, saved } = await claimAfter('failed')
    expect(second).toBe(id)
    expect(saved).toMatchObject([
      { id, status: 'sending', sentTo: 'new@example.com' },
    ])
  })
})

describe('saveReminderResult', () => {
  it('adds a sent reminder to the activity log, once', async () => {
    const { organizationId, invoiceId } = await setUp()
    const id = await claimReminder(organizationId, invoiceId, WEEK_AFTER)

    expect(await saveReminderResult(organizationId, id!, 'sent')).toBe(true)
    // Its result is already saved.
    expect(await saveReminderResult(organizationId, id!, 'sent')).toBe(false)
    expect(await saveReminderResult(organizationId, id!, 'failed')).toBe(false)

    expect(await remindersOf(invoiceId)).toMatchObject([{ status: 'sent' }])
    expect(await listInvoiceEvents(organizationId, invoiceId)).toMatchObject([
      { type: 'sent' },
      { type: 'reminder_sent', data: { to: TO, days: 7 } },
    ])
  })

  it('logs nothing when the reminder didn’t go out, or may not have', async () => {
    for (const status of ['failed', 'unknown'] as const) {
      const { organizationId, invoiceId } = await setUp()
      const id = await claimReminder(organizationId, invoiceId, WEEK_AFTER)
      expect(await saveReminderResult(organizationId, id!, status)).toBe(true)
      expect(await remindersOf(invoiceId)).toMatchObject([{ status }])
      expect(await listInvoiceEvents(organizationId, invoiceId)).toMatchObject([
        { type: 'sent' },
      ])
    }
  })
})

describe('closeDeadReminders', () => {
  it('gives up on claims older than an hour, and only on those', async () => {
    const claimed = async (minutesAgo: number, result?: 'failed') => {
      const { organizationId, invoiceId } = await setUp()
      const id = await claimReminder(organizationId, invoiceId, WEEK_AFTER)
      if (result) await saveReminderResult(organizationId, id!, result)
      await db
        .update(invoiceReminder)
        .set({ updatedAt: new Date(Date.now() - minutesAgo * 60_000) })
        .where(eq(invoiceReminder.id, id!))
      return { id: id!, organizationId, invoiceId }
    }
    const dead = await claimed(61)
    const running = await claimed(59)
    const failed = await claimed(61, 'failed')

    const closed = await closeDeadReminders()

    expect(closed).toContainEqual({ id: dead.id, invoiceId: dead.invoiceId })
    const status = async (row: { invoiceId: string }) =>
      (await remindersOf(row.invoiceId))[0].status
    expect(await status(dead)).toBe('unknown')
    expect(await status(running)).toBe('sending')
    expect(await status(failed)).toBe('failed')
    // Its email may have gone out, so it's never tried again.
    expect(
      await claimReminder(dead.organizationId, dead.invoiceId, WEEK_AFTER),
    ).toBeUndefined()
  })
})
