import { requireSession } from '@/lib/session'
import { redirect } from 'next/navigation'

export default async function SettingsPage() {
  await requireSession()
  redirect('/settings/profile')
}
