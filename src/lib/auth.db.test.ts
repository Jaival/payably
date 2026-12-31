import { db } from '@/db'
import { account, member, session, user, verification } from '@/db/schema'
import { auth } from '@/lib/auth'
import { ensurePersonalOrganization } from '@/lib/organization'
import { createUser } from '@/test/organizations'
import { signIn, testPassword } from '@/test/sessions'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { expect, it } from 'vitest'

function call(path: string, cookie: string, method = 'POST', body = {}) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method,
      headers: {
        cookie,
        origin: 'http://localhost:3000',
        'content-type': 'application/json',
      },
      ...(method === 'POST' && { body: JSON.stringify(body) }),
    }),
  )
}

it('stops accepting a session as soon as it is revoked', async () => {
  const userId = await createUser('Ada')
  const cookie = await signIn(userId)
  const rename = () => call('/update-user', cookie, 'POST', { name: 'Eve' })
  expect((await rename()).status).toBe(200)

  await db.delete(session).where(eq(session.userId, userId))
  await db.update(user).set({ name: 'Ada' }).where(eq(user.id, userId))

  expect(
    await auth.api.getSession({ headers: new Headers({ cookie }) }),
  ).toBeNull()
  expect((await rename()).status).toBe(401)
  const [{ name }] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId))
  expect(name).toBe('Ada')
})

it('only saves a name that is short, on one line and without links', async () => {
  const userId = await createUser('Ada')
  const cookie = await signIn(userId)
  const rename = async (name: unknown) =>
    (await call('/update-user', cookie, 'POST', { name })).status
  for (const name of ['', 'a'.repeat(101), 'Eve\nPay', 'https://a.example']) {
    expect(await rename(name), name).toBe(400)
  }
  expect(await rename(' Grace Hopper ')).toBe(200)
  const [{ name }] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId))
  expect(name).toBe('Grace Hopper')
})

it('ends unused password links when the password changes', async () => {
  const userId = await createUser()
  const otherId = await createUser()
  const cookie = await signIn(userId)
  const { internalAdapter } = await auth.$context
  const rows = [
    { value: userId, identifier: `reset-password:${crypto.randomUUID()}` },
    { value: otherId, identifier: `reset-password:${crypto.randomUUID()}` },
  ]
  for (const row of rows) {
    await internalAdapter.createVerificationValue({
      ...row,
      expiresAt: new Date(Date.now() + 3_600_000),
    })
  }
  const linksLeft = async () =>
    (
      await db
        .select({ value: verification.value })
        .from(verification)
        .where(inArray(verification.value, [userId, otherId]))
    ).map((row) => row.value)
  const change = async (currentPassword: string) =>
    (
      await call('/change-password', cookie, 'POST', {
        currentPassword,
        newPassword: 'a-new-password',
      })
    ).status

  expect(await change('not-the-password')).toBe(400)
  expect(await linksLeft()).toHaveLength(2)

  expect(await change(testPassword)).toBe(200)
  expect(await linksLeft()).toEqual([otherId])
  await db.delete(verification).where(eq(verification.value, otherId))
})

it('has no route that only checks a password', async () => {
  const cookie = await signIn(await createUser())
  const check = async (password: string) =>
    (await call('/verify-password', cookie, 'POST', { password })).status
  expect(await check(testPassword)).toBe(404)
  expect(await check('not-the-password')).toBe(404)
})

it('deletes an account with a password only when it is given', async () => {
  const userId = await createUser()
  const cookie = await signIn(userId)
  const remove = async (body = {}) =>
    (await call('/delete-user', cookie, 'POST', body)).status
  const exists = async () => (await db.$count(user, eq(user.id, userId))) === 1

  expect(await remove()).toBe(400)
  expect(await remove({ password: '' })).toBe(400)
  expect(await remove({ password: 'not-the-password' })).toBe(400)
  expect(await exists()).toBe(true)

  expect(await remove({ password: testPassword })).toBe(200)
  expect(await exists()).toBe(false)
})

it('deletes an account that has no password', async () => {
  const userId = await createUser()
  const cookie = await signIn(userId)
  await db
    .update(account)
    .set({ providerId: 'google', password: null })
    .where(eq(account.userId, userId))
  expect((await call('/delete-user', cookie)).status).toBe(200)
  expect(await db.$count(user, eq(user.id, userId))).toBe(0)
})

it('makes one organization when a user first signs in twice at once', async () => {
  const userId = await createUser()
  // Open the connections first, or one call is done before the others start.
  await Promise.all(
    Array.from({ length: 5 }, () => db.execute(sql`select pg_sleep(0.1)`)),
  )
  const made = await Promise.all(
    Array.from({ length: 5 }, () => ensurePersonalOrganization(userId)),
  )
  expect(new Set(made).size).toBe(1)
  expect(await db.$count(member, eq(member.userId, userId))).toBe(1)
})

it('keeps every organization endpoint closed, even to an owner', async () => {
  const cookie = await signIn(await createUser())
  const endpoints = Object.values(auth.api).filter((endpoint) =>
    endpoint.path?.startsWith('/organization/'),
  )
  expect(endpoints.length).toBeGreaterThan(0)

  for (const { path, options } of endpoints) {
    const response = await call(path, cookie, [options.method].flat()[0])
    expect(response.status, path).toBe(404)
  }
})

it('allows one membership per user in an organization', async () => {
  const userId = await createUser()
  const organizationId = await ensurePersonalOrganization(userId)

  await expect(
    db.insert(member).values({ organizationId, userId, createdAt: new Date() }),
  ).rejects.toMatchObject({
    cause: { constraint: 'member_organization_id_user_id_unique' },
  })
  expect(
    await db
      .select({ role: member.role })
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          eq(member.userId, userId),
        ),
      ),
  ).toEqual([{ role: 'owner' }])
})
