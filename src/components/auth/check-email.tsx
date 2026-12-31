'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { authClient } from '@/lib/auth-client'
import { emailLimits } from '@/lib/email/limits'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

type CheckEmailProps = {
  email: string
  description: string
  // Offers another link to confirm the email. Not for password resets.
  canResend?: boolean
}

export function CheckEmail({ email, description, canResend }: CheckEmailProps) {
  const [pending, setPending] = useState(false)
  // A link was just sent, and the server sends no other one for a while. It
  // doesn't say so, as that would show whether the account exists.
  const [waiting, setWaiting] = useState(true)

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(
      () => setWaiting(false),
      // The server starts counting a little later.
      emailLimits.accountEveryMs + 5_000,
    )
    return () => clearTimeout(timer)
  }, [waiting])

  async function resend() {
    setPending(true)
    const { error } = await authClient.sendVerificationEmail({ email })
    setPending(false)
    if (error) {
      toast.error(error.message ?? 'Could not send the email. Try again.')
    } else {
      toast.success('Sent another link')
      setWaiting(true)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          <h1>Check your email</h1>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        We sent it to <span className="font-medium">{email}</span>. It can take
        a minute to arrive; check your spam folder too. You can ask for another
        one after a minute, up to {emailLimits.accountPerAddress} a day.
      </CardContent>
      <CardFooter className="justify-between gap-3">
        <Link
          href="/sign-in"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
        {canResend && (
          <Button
            variant="outline"
            disabled={pending || waiting}
            onClick={resend}
          >
            {pending && <Loader2 className="animate-spin" />}
            Resend email
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
