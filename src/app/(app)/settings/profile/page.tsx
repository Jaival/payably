import { DeleteAccount } from '@/components/settings/delete-account'
import { PasswordForm } from '@/components/settings/password-form'
import { ProfileForm } from '@/components/settings/profile-form'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { auth } from '@/lib/auth'
import { requireSession } from '@/lib/session'
import { Download } from 'lucide-react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'

export const metadata: Metadata = { title: 'Profile' }

export default async function ProfileSettingsPage() {
  const { user } = await requireSession()
  const accounts = await auth.api.listUserAccounts({
    headers: await headers(),
  })
  // Google-only users have no password to change.
  const hasPassword = accounts.some(
    (account) => account.providerId === 'credential',
  )

  return (
    <>
      <ProfileForm name={user.name} email={user.email} />
      {hasPassword ? (
        <PasswordForm />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>
              You sign in with Google, so there is no password to change.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Your data</CardTitle>
          <CardDescription>
            Your profile, business, clients, invoices and payments in one JSON
            file. Invoice PDFs are on each invoice’s page.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button variant="outline" asChild>
            <a href="/settings/profile/export" download>
              <Download />
              Download your data
            </a>
          </Button>
        </CardFooter>
      </Card>
      <DeleteAccount email={user.email} hasPassword={hasPassword} />
    </>
  )
}
