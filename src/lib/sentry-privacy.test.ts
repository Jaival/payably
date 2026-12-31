import { DrizzleQueryError } from 'drizzle-orm'
import { expect, it } from 'vitest'

import { scrub, scrubText } from '@/lib/sentry-privacy'

const token = 'aB3_-x'.repeat(6).slice(0, 32)

it('hides the secret in invoice links, keeping the rest of the URL', () => {
  expect(scrubText(`https://payably.test/i/${token}/pdf?x=1`)).toBe(
    'https://payably.test/i/[token]/pdf?x=1',
  )
  expect(scrubText('/invoices/123')).toBe('/invoices/123')
})

it('hides the secret in password links, as a path and as a query', () => {
  expect(scrubText(`/api/auth/reset-password/${token}?callbackURL=x`)).toBe(
    '/api/auth/reset-password/[token]?callbackURL=x',
  )
  expect(scrubText(`/reset-password?new=&token=${token}#top`)).toBe(
    '/reset-password?new=&token=[removed]#top',
  )
})

it('hides searches, keeping the other filters', () => {
  expect(scrubText('/invoices?q=Lovelace+Ltd&status=paid')).toBe(
    '/invoices?q=[removed]&status=paid',
  )
})

it('hides the values in a failed query, even over several lines', () => {
  const error = new DrizzleQueryError(
    'insert into "client" values ($1, $2)',
    ['Lovelace Ltd', 'line one\nline two'],
    new Error('connection refused'),
  )

  expect(scrubText(error.message)).toBe(
    'Failed query: insert into "client" values ($1, $2)\nparams: [removed]',
  )
  const stack = scrubText(error.stack!)
  expect(stack).not.toContain('Lovelace')
  expect(stack).not.toContain('line two')
  expect(stack).toContain('\n    at ')
})

it('reaches strings nested in objects and arrays', () => {
  expect(
    scrub({ request: { url: `/i/${token}` }, list: [`/i/${token}`], n: 1 }),
  ).toEqual({ request: { url: '/i/[token]' }, list: ['/i/[token]'], n: 1 })
})
