'use client'

import { TextField } from '@/components/form-fields'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { authClient } from '@/lib/auth-client'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type DeleteAccountProps = { email: string; hasPassword: boolean }

export function DeleteAccount({ email, hasPassword }: DeleteAccountProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const confirmation = String(
      new FormData(event.currentTarget).get('confirmation'),
    )
    // Google-only users have no password, so they type their email instead.
    if (!hasPassword && confirmation.trim().toLowerCase() !== email) {
      setError('That isn’t the email of this account.')
      return
    }

    setPending(true)
    setError(undefined)
    const { error } = await authClient.deleteUser(
      hasPassword ? { password: confirmation } : {},
    )
    if (error) {
      setPending(false)
      setError(
        // Without a password, the sign-in must be less than a day old.
        error.code === 'SESSION_EXPIRED'
          ? 'Sign out, sign in again, then delete your account.'
          : (error.message ?? 'Could not delete your account.'),
      )
      return
    }
    router.push('/')
    // Drop everything cached for the old account.
    router.refresh()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Deletes your account and your business for good: clients, invoices,
          payments and logos. Download your data first, as you may need your
          invoices for tax.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <AlertDialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            setError(undefined)
          }}
        >
          <AlertDialogTrigger asChild>
            <Button variant="destructive">Delete account</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  Invoice links you sent to clients stop working. It can’t be
                  undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              {hasPassword ? (
                <TextField
                  name="confirmation"
                  label="Your password"
                  type="password"
                  autoComplete="current-password"
                  required
                  error={error}
                />
              ) : (
                <TextField
                  name="confirmation"
                  label={`Type ${email} to confirm`}
                  autoComplete="off"
                  required
                  error={error}
                />
              )}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <Button type="submit" variant="destructive" disabled={pending}>
                  {pending && <Loader2 className="animate-spin" />}
                  Delete account
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  )
}
