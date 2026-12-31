import { db } from '@/db'
import { dailyCount, member } from '@/db/schema'
import { today } from '@/lib/dates'
import { getActiveOrganization, getBusinessProfile } from '@/lib/organization'
import { createOrganization, createUser } from '@/test/organizations'
import { signIn } from '@/test/sessions'
import { headers } from 'next/headers'
import { put } from '@vercel/blob'
import sharp from 'sharp'
import { expect, it, vi } from 'vitest'
import { saveBusinessProfile } from './actions'

vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('next/cache', () => ({ refresh: vi.fn() }))
// Never the real file store.
vi.mock('@vercel/blob', () => ({
  put: vi.fn(async () => ({ url: 'https://store.example/logo.png' })),
}))
vi.mock(import('@/env/server'), async (original) => ({
  env: { ...(await original()).env, BLOB_READ_WRITE_TOKEN: 'test' },
}))

// Saves the business as a user whose only organization is one they have the
// role in.
async function saveAs(role: string, logo?: Buffer, uploadsToday = 0) {
  const userId = await createUser()
  const organizationId = await createOrganization('OLD')
  await db
    .insert(member)
    .values({ organizationId, userId, role, createdAt: new Date() })
  if (uploadsToday) {
    await db.insert(dailyCount).values({
      key: `logo:${organizationId}`,
      day: today('UTC'),
      count: uploadsToday,
    })
  }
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
  if (logo) form.set('logo', new File([new Uint8Array(logo)], 'logo.png'))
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

const logo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#0b6b6b' } })
    .png()
    .toBuffer()

it('refuses another logo once the day’s limit is reached', async () => {
  vi.mocked(put).mockClear()
  expect(await saveAs('owner', await logo(200, 50), 20)).toMatchObject({
    status: 'error',
    name: 'Test business',
  })
  expect(put).not.toHaveBeenCalled()
  expect(await saveAs('owner', undefined, 20)).toMatchObject({
    status: 'success',
  })
})

it('stores a smaller copy of the logo, and refuses one too large to open', async () => {
  expect(await saveAs('owner', await logo(4001, 4000))).toMatchObject({
    status: 'error',
    name: 'Test business',
  })
  expect(put).not.toHaveBeenCalled()

  expect(await saveAs('owner', await logo(2000, 500))).toMatchObject({
    status: 'success',
  })
  const stored = vi.mocked(put).mock.calls[0][1] as Buffer
  expect(await sharp(stored).metadata()).toMatchObject({
    width: 1000,
    height: 250,
  })
})
