import { db } from '@/db'
import { user } from '@/db/schema'
import { auth } from '@/lib/auth'
import { eq } from 'drizzle-orm'

export const testPassword = 'correct-horse-battery'

// Signs a user from createUser in with a password, the way the app does, and
// returns the Cookie header their browser would send.
export async function signIn(userId: string) {
  const { internalAdapter, password } = await auth.$context
  await internalAdapter.linkAccount({
    userId,
    providerId: 'credential',
    accountId: userId,
    password: await password.hash(testPassword),
  })
  const [{ email }] = await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.id, userId))
    .returning({ email: user.email })
  const { headers } = await auth.api.signInEmail({
    body: { email, password: testPassword },
    returnHeaders: true,
  })
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
}
