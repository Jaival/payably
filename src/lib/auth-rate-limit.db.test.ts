import { db } from '@/db'
import { rateLimit } from '@/db/schema'
import { auth } from '@/lib/auth'
import { eq } from 'drizzle-orm'
import { randomInt } from 'node:crypto'
import { afterAll, expect, it } from 'vitest'

// An address only this run uses.
const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`
const key = `${address}|/sign-in/email`

afterAll(async () => {
  await db.delete(rateLimit).where(eq(rateLimit.key, key))
  await db.$client.end()
})

async function signIn() {
  const response = await auth.handler(
    new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': address,
      },
      body: JSON.stringify({
        email: 'nobody@example.com',
        password: 'wrong-password',
      }),
    }),
  )
  return response.status
}

it('counts sign-in attempts made on other instances', async () => {
  // Off outside production builds.
  ;(await auth.$context).rateLimit.enabled = true
  // Two attempts handled elsewhere; this instance only sees the database.
  await db.insert(rateLimit).values({ key, count: 2, lastRequest: Date.now() })

  // The third and last allowed in 10 seconds, then one too many.
  expect(await signIn()).toBe(401)
  expect(await signIn()).toBe(429)
})
