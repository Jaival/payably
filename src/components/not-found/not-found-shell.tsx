import { LegalLinks } from '@/components/legal/legal-links'
import { Logo } from '@/components/logo'
import Link from 'next/link'

// The frame of a 404 outside the signed-in app.
export function NotFoundShell({
  action,
  children,
}: {
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col loud:bg-dots">
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 md:px-8 brutal:border-b-2">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo className="size-7" />
          <span className="font-heading text-xl font-bold tracking-tight">
            Payably
          </span>
        </Link>
        {action}
      </header>
      {children}
      <footer className="border-t bg-background brutal:border-t-2">
        <LegalLinks className="px-4 py-5 md:px-8" />
      </footer>
    </div>
  )
}
