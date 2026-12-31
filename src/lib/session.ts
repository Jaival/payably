import { auth } from '@/lib/auth'
import { ensurePersonalOrganization, getMemberRole } from '@/lib/organization'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'

// One session lookup per request, however many components ask for it.
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
)

// For pages that need a signed-in user. Nothing else gates the signed-in
// routes, so every page, route handler and action calls this (or
// requireOrganizationId) itself.
export async function requireSession() {
  const session = await getSession()
  if (!session) redirect('/sign-in')
  return session
}

// The organization the signed-in user works in. Every session gets one when
// it's created. It only counts while the user is a member; otherwise they
// work in their own.
export const requireOrganizationId = cache(async () => {
  const { user, session } = await requireSession()
  const active = session.activeOrganizationId
  if (active && (await getMemberRole(user.id, active))) return active
  return ensurePersonalOrganization(user.id)
})
