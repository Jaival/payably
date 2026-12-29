import { NotFoundShell } from '@/components/not-found/not-found-shell'
import { RegisterGap } from '@/components/not-found/register-gap'
import { TornPage } from '@/components/not-found/torn-page'
import { Button } from '@/components/ui/button'
import { getSession } from '@/lib/session'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Page not found' }

// Every address without a page. Next.js sends this along with every page of
// the app, so keep it small.
export default async function NotFound() {
  const title = 'There’s no page at this address.'

  if (await getSession()) {
    return (
      <NotFoundShell>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:py-14">
          <RegisterGap
            title={title}
            lead="Check it for a typo, or pick up from one of these pages."
          />
        </main>
      </NotFoundShell>
    )
  }

  return (
    <NotFoundShell
      action={
        <Button variant="outline" asChild>
          <Link href="/sign-in">Sign in</Link>
        </Button>
      }
    >
      <TornPage
        title={title}
        lead="Check it for a typo, or start again from the home page."
      >
        <Button size="lg" asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
      </TornPage>
    </NotFoundShell>
  )
}
