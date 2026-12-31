import { db } from '@/db'
import { member } from '@/db/schema'
import { getActiveOrganization, getBusinessProfile } from '@/lib/organization'
import { createOrganization, createUser } from '@/test/organizations'
import { signIn } from '@/test/sessions'
import { headers } from 'next/headers'
import { expect, it, vi } from 'vitest'
import { saveBusinessProfile } from './actions'

vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('next/cache', () => ({ refresh: vi.fn() }))

// Saves the business as a user whose only organization is one they have the
// role in.
async function saveAs(role: string) {
  const userId = await createUser()
  const organizationId = await createOrganization('OLD')
  await db
    .insert(member)
    .values({ organizationId, userId, role, createdAt: new Date() })
  const cookie = await signIn(userId)
  vi.mocked(headers).mockResolvedValue(new Headers({ cookie }) as never)

  const form = new FormData()
  for (const [field, value] of Object.entries({
    name: 'Renamed',
    defaultCurrency: 'EUR',
    invoicePrefix: 'NEW',
    timeZone: 'UTC',
    publicStyle: 'clean',
  })) {
    form.set(field, value)
  }
  const { status } = await saveBusinessProfile({ status: 'idle' }, form)
  return {
    status,
    name: (await getActiveOrganization(organizationId))?.name,
    prefix: (await getBusinessProfile(organizationId))?.invoicePrefix,
  }
}

it.each(['owner', 'admin'])('lets an %s change the business', async (role) => {
  expect(await saveAs(role)).toEqual({
    status: 'success',
    name: 'Renamed',
    prefix: 'NEW',
  })
})

it('refuses a plain member', async () => {
  expect(await saveAs('member')).toEqual({
    status: 'error',
    name: 'Test business',
    prefix: 'OLD',
  })
})
