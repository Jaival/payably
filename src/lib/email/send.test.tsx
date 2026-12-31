import { countEmail } from '@/lib/email/counts'
import { log } from '@/lib/logger'
import type { ErrorResponse } from 'resend'
import { beforeEach, expect, it, vi } from 'vitest'

import { sendEmail } from './send'

const send = vi.hoisted(() => vi.fn())

// Never the real Resend, whatever the environment holds.
vi.mock('resend', () => ({
  Resend: class {
    emails = { send }
  },
}))
vi.mock('@/env/server', () => ({
  env: { RESEND_API_KEY: 'test-key', EMAIL_FROM: 'Payably <test@example.com>' },
}))
vi.mock('@/lib/email/counts', () => ({ countEmail: vi.fn() }))
vi.mock('@/lib/logger', () => ({ log: { error: vi.fn(), warn: vi.fn() } }))

const email = {
  to: 'client@example.com',
  sentAs: { type: 'reminder' } as const,
  subject: 'Invoice INV-0001 from Acme is overdue',
  react: <p>Hello</p>,
}
const idempotencyKey = 'invoice-reminder/1'

const answer = (
  name: ErrorResponse['name'],
  statusCode: ErrorResponse['statusCode'],
) =>
  send.mockResolvedValue({
    data: null,
    error: { name, statusCode, message: '' },
  })

beforeEach(() => {
  send.mockReset()
  vi.mocked(log.error).mockReset()
  vi.mocked(countEmail).mockReset().mockResolvedValue(true)
})

it('sends nothing, and makes no attachment, once a limit is reached', async () => {
  vi.mocked(countEmail).mockResolvedValue(false)
  const content = vi.fn()
  expect(
    await sendEmail({
      ...email,
      attachments: [{ filename: 'a.pdf', content }],
    }),
  ).toBe('rate_limited')
  expect(countEmail).toHaveBeenCalledWith(email.to, email.sentAs)
  expect(content).not.toHaveBeenCalled()
  expect(send).not.toHaveBeenCalled()
})

it('passes the idempotency key on', async () => {
  send.mockResolvedValue({ data: { id: '1' }, error: null })
  expect(await sendEmail({ ...email, idempotencyKey })).toBe('sent')
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ to: email.to, subject: email.subject }),
    { idempotencyKey },
  )
})

it.each([
  ['validation_error', 422, 'refused'],
  ['internal_server_error', 500, 'refused'],
  ['rate_limit_exceeded', 429, 'rate_limited'],
  ['daily_quota_exceeded', 429, 'rate_limited'],
  // No HTTP answer: it may have been accepted.
  ['application_error', null, 'unknown'],
  // The first try is still being handled.
  ['concurrent_idempotent_requests', 409, 'unknown'],
  // The first try was accepted, with other content.
  ['invalid_idempotent_request', 409, 'sent'],
] as const)('tells %s (%s) apart as %s', async (name, status, result) => {
  answer(name, status)
  expect(await sendEmail({ ...email, idempotencyKey })).toBe(result)
})

it('logs the key instead of the subject, which names the business', async () => {
  answer('validation_error', 422)
  await sendEmail({ ...email, idempotencyKey })
  expect(log.error).toHaveBeenCalledWith('Could not send email', {
    idempotencyKey,
    error: expect.objectContaining({ statusCode: 422 }),
  })
})
