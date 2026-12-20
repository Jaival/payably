import { LegalLinks } from '@/components/legal/legal-links'
import { Logo } from '@/components/logo'
import Link from 'next/link'

// The privacy policy and the terms: plain text pages, open to everyone.
export default function LegalLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="size-7" />
            <span className="font-heading text-xl font-bold tracking-tight">
              Payably
            </span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <article className="flex flex-col gap-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h2]:mt-6 [&_h2]:border-t [&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:font-semibold [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
          {children}
        </article>
      </main>
      <footer className="border-t">
        <LegalLinks className="mx-auto max-w-3xl px-6 py-6" />
      </footer>
    </div>
  )
}
