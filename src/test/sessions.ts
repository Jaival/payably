import { db } from '@/db'
import { user } from '@/db/schema'
import { auth } from '@/lib/auth'
import { eq } from 'drizzle-orm'

const password = 'correct-horse-battery'

// Signs a user from createUser in with a password, the way the app does, and
// returns the Cookie header their browser would send.
export async function signIn(userId: string) {
  const { internalAdapter, password: hasher } = await auth.$context
  await internalAdapter.linkAccount({
    userId,
    providerId: 'credential',
    accountId: userId,
    password: await hasher.hash(password),
  })
  const [{ email }] = await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.id, userId))
    .returning({ email: user.email })
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  })
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
}
