import { sendEmail, type SendResult } from '@/lib/email/send'
import { getInvoice } from '@/lib/invoices/queries'
import {
  claimReminder,
  closeDeadReminders,
  listReminderCandidates,
  saveReminderResult,
} from '@/lib/invoices/reminder-queries'
import { log } from '@/lib/logger'
import { beforeEach, expect, it, vi } from 'vitest'

import { sendDueReminders } from './reminder-job'

// The rules of a run. What the queries do is tested against a database
// (reminder-queries.db.test.ts), and a whole run in e2e/reminders.spec.ts.
const email = vi.hoisted(() => ({ on: true }))
vi.mock('@/lib/email/send', () => ({
  get emailEnabled() {
    return email.on
  },
  sendEmail: vi.fn(),
}))
vi.mock('@/lib/invoices/queries', () => ({ getInvoice: vi.fn() }))
vi.mock('@/lib/invoices/reminder-queries', () => ({
  claimReminder: vi.fn(),
  closeDeadReminders: vi.fn(),
  listReminderCandidates: vi.fn(),
  saveReminderResult: vi.fn(),
}))
vi.mock('@/lib/logger', () => ({ log: { error: vi.fn(), info: vi.fn() } }))
vi.mock('@/lib/invoices/links', () => ({
  publicInvoiceUrl: (token: string) => `https://payably.example/i/${token}`,
}))

type Candidate = Awaited<ReturnType<typeof listReminderCandidates>>[number]

const candidate = (
  invoiceId: string,
  values: Partial<Candidate> = {},
): Candidate => ({
  organizationId: 'org',
  invoiceId,
  to: `${invoiceId}@example.com`,
  dueDate: '2026-10-31',
  days: [7],
  sentOn: '2026-10-01',
  today: '2026-11-07',
  ...values,
})

const candidates = (...listed: Candidate[]) =>
  vi.mocked(listReminderCandidates).mockResolvedValue(listed)

const results = (...answers: SendResult[]) => {
  for (const answer of answers) {
    vi.mocked(sendEmail).mockResolvedValueOnce(answer)
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  email.on = true
  vi.mocked(closeDeadReminders).mockResolvedValue([])
  // Reminders are named after their invoice, to follow them in the tests.
  vi.mocked(claimReminder).mockImplementation(async (_, id) => `claim-${id}`)
  vi.mocked(sendEmail).mockResolvedValue('sent')
  vi.mocked(getInvoice).mockResolvedValue({
    number: 'INV-0001',
    currency: 'EUR',
    total: 119000,
    amountPaid: 0,
    publicToken: 'token',
    businessDetails: { name: 'Acme', email: 'billing@acme.example' },
  } as Awaited<ReturnType<typeof getInvoice>>)
})

it('touches nothing while email is off', async () => {
  email.on = false
  expect(await sendDueReminders()).toBeUndefined()
  expect(closeDeadReminders).not.toHaveBeenCalled()
  expect(claimReminder).not.toHaveBeenCalled()
})

it('sends what is due, and leaves the rest alone', async () => {
  candidates(candidate('a'), candidate('early', { today: '2026-11-06' }))
  expect(await sendDueReminders()).toEqual({
    due: 1,
    sent: 1,
    failed: 0,
    unknown: 0,
    leftOver: 0,
  })
  expect(claimReminder).toHaveBeenCalledExactlyOnceWith('org', 'a', {
    days: 7,
    to: 'a@example.com',
  })
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      to: 'a@example.com',
      subject: 'Invoice INV-0001 from Acme is overdue',
      replyTo: 'billing@acme.example',
      idempotencyKey: 'invoice-reminder/claim-a',
    }),
  )
  expect(saveReminderResult).toHaveBeenCalledExactlyOnceWith(
    'org',
    'claim-a',
    'sent',
  )
})

it('is not overdue on the due date, but is the day after', async () => {
  candidates(
    candidate('on', { days: [0], today: '2026-10-31' }),
    candidate('late', { days: [0], today: '2026-11-01' }),
  )
  await sendDueReminders()
  expect(
    vi.mocked(sendEmail).mock.calls.map(([{ subject }]) => subject),
  ).toEqual([
    'Reminder: invoice INV-0001 from Acme is due Oct 31, 2026',
    'Invoice INV-0001 from Acme is overdue',
  ])
})

it('sends nothing without a claim', async () => {
  candidates(candidate('a'))
  vi.mocked(claimReminder).mockResolvedValue(undefined)
  expect(await sendDueReminders()).toMatchObject({ due: 0, sent: 0 })
  expect(sendEmail).not.toHaveBeenCalled()
})

it('tries once more when there is no answer, with the same key', async () => {
  candidates(candidate('a'), candidate('b'))
  results('unknown', 'sent', 'unknown', 'unknown')
  expect(await sendDueReminders()).toMatchObject({ sent: 1, unknown: 1 })
  expect(
    vi.mocked(sendEmail).mock.calls.map(([sent]) => sent.idempotencyKey),
  ).toEqual([
    'invoice-reminder/claim-a',
    'invoice-reminder/claim-a',
    'invoice-reminder/claim-b',
    'invoice-reminder/claim-b',
  ])
  expect(saveReminderResult).toHaveBeenCalledWith('org', 'claim-a', 'sent')
  expect(saveReminderResult).toHaveBeenCalledWith('org', 'claim-b', 'unknown')
})

it('says a reminder may have gone out when trying again reaches a limit', async () => {
  candidates(candidate('a'))
  results('unknown', 'rate_limited')
  expect(await sendDueReminders()).toMatchObject({ failed: 0, unknown: 1 })
  expect(saveReminderResult).toHaveBeenCalledWith('org', 'claim-a', 'unknown')
})

it('goes on after a refusal, but stops at a sending limit', async () => {
  candidates(...['a', 'b', 'c', 'd'].map((id) => candidate(id)))
  results('refused', 'rate_limited')
  expect(await sendDueReminders()).toMatchObject({
    due: 4,
    failed: 2,
    leftOver: 2,
  })
  expect(saveReminderResult).toHaveBeenCalledWith('org', 'claim-a', 'failed')
  expect(saveReminderResult).toHaveBeenCalledWith('org', 'claim-b', 'failed')
  expect(claimReminder).toHaveBeenCalledTimes(2)
})

it('stops after 50, starting with the ones left over from before', async () => {
  candidates(
    ...Array.from({ length: 50 }, (_, n) => candidate(`today-${n}`)),
    // Due on Nov 5, so this is its last day.
    candidate('left-over', { dueDate: '2026-10-29' }),
  )
  expect(await sendDueReminders()).toMatchObject({
    due: 51,
    sent: 50,
    leftOver: 1,
  })
  expect(vi.mocked(claimReminder).mock.calls[0][1]).toBe('left-over')
})

it('raises an error for reminders a dead run left behind', async () => {
  candidates()
  vi.mocked(closeDeadReminders).mockResolvedValue([
    { id: 'claim', invoiceId: 'invoice' },
  ])
  await sendDueReminders()
  // With an error attribute, which is what opens a Sentry issue.
  expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
    invoiceIds: ['invoice'],
    error: expect.any(Error),
  })
})
