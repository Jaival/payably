import { db } from '@/db'
import { user } from '@/db/schema'
import { auth } from '@/lib/auth'
import { createUser, deleteAfterTests } from '@/test/organizations'
import { eq } from 'drizzle-orm'
import { beforeEach, expect, it, vi } from 'vitest'

// Email is on here, and what would go out is kept instead.
const { links } = vi.hoisted(() => ({ links: [] as string[] }))
vi.mock('@/lib/email/send', () => ({
  emailEnabled: true,
  sendEmail: async ({ react }: { react: React.ReactElement }) => {
    links.push((react.props as { action: { url: string } }).action.url)
    return 'sent'
  },
}))

beforeEach(() => {
  links.length = 0
})

function post(path: string, body: object) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

const signInStatus = async (email: string, password: string) =>
  (await post('/sign-in/email', { email, password })).status

const isVerified = async (email: string) => {
  const [{ emailVerified }] = await db
    .select({ emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.email, email))
  return emailVerified
}

// Opens the emailed link, which must not sign anyone in by itself, and
// returns the token it hands to the reset-password page.
async function openLink() {
  expect(links).toHaveLength(1)
  const response = await auth.handler(new Request(links[0]))
  expect(response.headers.getSetCookie()).toEqual([])
  const page = new URL(response.headers.get('location')!)
  expect(page.pathname).toBe('/reset-password')
  return page.searchParams.get('token')
}

it('only accepts the password set from the emailed link', async () => {
  const email = `${crypto.randomUUID()}@example.com`
  const signUp = await post('/sign-up/email', {
    name: 'Ada',
    email,
    password: 'typed-at-sign-up',
  })
  expect(signUp.status).toBe(200)
  await deleteAfterTests(email)

  const token = await openLink()
  expect(await isVerified(email)).toBe(false)
  expect(await signInStatus(email, 'typed-at-sign-up')).toBe(401)

  const newPassword = 'set-from-the-link'
  expect((await post('/reset-password', { token, newPassword })).status).toBe(
    200,
  )
  expect(await isVerified(email)).toBe(true)
  expect(await signInStatus(email, 'typed-at-sign-up')).toBe(401)
  expect(await signInStatus(email, newPassword)).toBe(200)
})

it('replaces the password of an account that was never confirmed', async () => {
  const userId = await createUser()
  const { internalAdapter, password } = await auth.$context
  await internalAdapter.linkAccount({
    userId,
    providerId: 'credential',
    accountId: userId,
    password: await password.hash('never-confirmed'),
  })
  const [{ email }] = await db
    .update(user)
    .set({ emailVerified: false })
    .where(eq(user.id, userId))
    .returning({ email: user.email })

  // Refused, but sends the link.
  expect(await signInStatus(email, 'never-confirmed')).toBe(403)
  const token = await openLink()
  await post('/reset-password', { token, newPassword: 'set-from-the-link' })

  expect(await isVerified(email)).toBe(true)
  expect(await signInStatus(email, 'never-confirmed')).toBe(401)
  expect(await signInStatus(email, 'set-from-the-link')).toBe(200)
})
