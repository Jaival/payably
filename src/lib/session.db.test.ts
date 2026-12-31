import { db } from '@/db'
import { member } from '@/db/schema'
import { auth } from '@/lib/auth'
import { ensurePersonalOrganization } from '@/lib/organization'
import { requireOrganizationId } from '@/lib/session'
import { createOrganization, createUser } from '@/test/organizations'
import { signIn } from '@/test/sessions'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { expect, it, vi } from 'vitest'

vi.mock('next/headers', () => ({ headers: vi.fn() }))

it('works in the active organization only while the user belongs to it', async () => {
  const userId = await createUser()
  const own = await ensurePersonalOrganization(userId)
  const shared = await createOrganization()
  await db
    .insert(member)
    .values({ organizationId: shared, userId, createdAt: new Date() })

  const cookie = await signIn(userId)
  vi.mocked(headers).mockResolvedValue(new Headers({ cookie }) as never)
  const { internalAdapter } = await auth.$context
  const [{ token }] = await internalAdapter.listSessions(userId)
  await internalAdapter.updateSession(token, { activeOrganizationId: shared })
  expect(await requireOrganizationId()).toBe(shared)

  await db
    .delete(member)
    .where(and(eq(member.organizationId, shared), eq(member.userId, userId)))
  expect(await requireOrganizationId()).toBe(own)
})
