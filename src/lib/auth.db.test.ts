import { db } from '@/db'
import { member, session, user } from '@/db/schema'
import { auth } from '@/lib/auth'
import { ensurePersonalOrganization } from '@/lib/organization'
import { createUser } from '@/test/organizations'
import { signIn } from '@/test/sessions'
import { and, eq } from 'drizzle-orm'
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
