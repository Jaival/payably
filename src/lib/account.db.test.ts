import { db } from '@/db'
import { member, user } from '@/db/schema'
import { deleteOwnBusinesses, exportAccount } from '@/lib/account'
import {
  createInvoice,
  markInvoiceSent,
  recordPayment,
} from '@/lib/invoices/queries'
import { claimReminder } from '@/lib/invoices/reminder-queries'
import {
  ensurePersonalOrganization,
  getActiveOrganization,
} from '@/lib/organization'
import {
  createClient,
  createOrganization,
  createUser,
} from '@/test/organizations'
import { del, list } from '@vercel/blob'
import { eq } from 'drizzle-orm'
import { beforeEach, expect, it, vi } from 'vitest'

// Never the real file store, whatever .env.local holds.
vi.mock('@vercel/blob', () => ({ list: vi.fn(), del: vi.fn() }))
vi.mock('@/env/server', async (original) => {
  const { env } = await original<typeof import('@/env/server')>()
  return {
    env: {
      DATABASE_URL: env.DATABASE_URL,
      NODE_ENV: env.NODE_ENV,
      BLOB_READ_WRITE_TOKEN: 'test-token',
    },
  }
})

const logo = 'https://blob.example/logos/old.png'

beforeEach(() => {
  vi.mocked(list).mockReset()
  vi.mocked(list).mockResolvedValue({
    blobs: [{ url: logo }],
    hasMore: false,
  } as Awaited<ReturnType<typeof list>>)
  vi.mocked(del).mockReset()
})

async function sentInvoice(organizationId: string) {
  const id = await createInvoice(organizationId, {
    clientId: await createClient(organizationId),
    currency: 'EUR',
    issueDate: '2026-10-01',
    dueDate: '2026-10-31',
    notes: null,
    terms: null,
    lines: [
      {
        description: 'Work',
        quantity: 1500,
        unitPrice: 10000,
        taxRate: 1900,
        discountRate: 0,
      },
    ],
  })
  await markInvoiceSent(organizationId, id!)
  return id!
}

it('exports invoices with their lines, payments, events and reminders, without link tokens', async () => {
  const userId = await createUser('Ada')
  const organizationId = await createOrganization('ADA')
  const id = await sentInvoice(organizationId)
  await recordPayment(organizationId, id, {
    amount: 500,
    receivedOn: '2026-10-05',
    method: 'cash',
    reference: 'till',
  })
  await claimReminder(organizationId, id, { days: 7, to: 'c@example.com' })

  const exported = await exportAccount(userId, organizationId)

  expect(exported.account.name).toBe('Ada')
  expect(exported.business).toMatchObject({ invoicePrefix: 'ADA' })
  expect(exported.clients).toHaveLength(1)
  expect(exported.invoices).toMatchObject([
    {
      id,
      number: 'ADA-0001',
      total: 17850,
      lines: [{ description: 'Work', quantity: 1500 }],
      payments: [{ amount: 500, reference: 'till' }],
      events: [{ type: 'sent' }, { type: 'payment_recorded' }],
      reminders: [{ days: 7, status: 'sending', sentTo: 'c@example.com' }],
    },
  ])
  expect(JSON.stringify(exported)).not.toContain('publicToken')
})

it('deletes the business with its invoices and logos', async () => {
  const userId = await createUser()
  const organizationId = await ensurePersonalOrganization(userId)
  await sentInvoice(organizationId)

  await deleteOwnBusinesses(userId)

  expect(await getActiveOrganization(organizationId)).toBeUndefined()
  expect((await exportAccount(userId, organizationId)).invoices).toEqual([])
  expect(list).toHaveBeenCalledWith({ prefix: `logos/${organizationId}/` })
  expect(del).toHaveBeenCalledWith([logo])
})

it('keeps the business when its logos can’t be deleted', async () => {
  const userId = await createUser()
  const organizationId = await ensurePersonalOrganization(userId)
  vi.mocked(del).mockRejectedValue(new Error('Blob is down'))

  await expect(deleteOwnBusinesses(userId)).rejects.toThrow('Blob is down')

  expect(await getActiveOrganization(organizationId)).toBeDefined()
})

it('keeps a business that others belong to', async () => {
  const userId = await createUser()
  const organizationId = await ensurePersonalOrganization(userId)
  await db.insert(member).values({
    organizationId,
    userId: await createUser('Colleague'),
    createdAt: new Date(),
  })

  await deleteOwnBusinesses(userId)
  await db.delete(user).where(eq(user.id, userId))

  expect(await getActiveOrganization(organizationId)).toBeDefined()
  expect(del).not.toHaveBeenCalled()
})
