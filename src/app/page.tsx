import { LegalLinks } from '@/components/legal/legal-links'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

const sampleLines = [
  { description: 'Design system audit (24h)', amount: '€2,400.00' },
  { description: 'VAT 19%', amount: '€456.00', muted: true },
]

const workflow = [
  {
    step: '01',
    title: 'Draft in a minute',
    detail:
      'Pick a client, add line items with per-line tax or discount, and see exact minor-unit totals as you type.',
  },
  {
    step: '02',
    title: 'Email PDF + live link',
    detail:
      'Send locks the invoice, assigns the next number, emails a print-ready PDF, and logs every delivery. Email is not live yet.',
  },
  {
    step: '03',
    title: 'Know what’s late',
    detail:
      'Record full or partial payments per currency and see paid, awaiting, and overdue balances at a glance.',
  },
]

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="size-7" />
            <span className="font-heading text-xl font-bold tracking-tight">
              Payably
            </span>
          </Link>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/sign-up">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-16 px-6 py-16 md:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="flex flex-col gap-6">
            <p className="font-figures text-xs font-semibold tracking-widest text-primary uppercase brutal:text-foreground">
              Invoicing for freelancers &amp; solo studios
            </p>
            <h1 className="font-heading text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              Know who owes you, down to the cent.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Write an invoice in 60 seconds, email a crisp PDF and public link,
              and keep a ruled ledger of every payment received or overdue.
            </p>
            <p className="max-w-lg text-sm text-muted-foreground">
              <strong className="font-medium text-foreground">
                Work in progress:
              </strong>{' '}
              sending by email is not live yet. For now, share invoices by link
              or PDF.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/sign-up">
                  Create free account
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          </div>

          {/* Product-anchored paper invoice slip preview with torn bottom edge. */}
          <div aria-hidden className="flex flex-col">
            <div className="border border-b-0 bg-card p-6 brutal:border-2 brutal:shadow-brutal">
              <div className="flex items-start justify-between gap-4 border-b pb-4">
                <div>
                  <p className="font-figures text-xs text-muted-foreground">
                    INVOICE
                  </p>
                  <p className="mt-0.5 font-figures text-lg font-semibold">
                    INV-0004
                  </p>
                </div>
                <span className="border-[1.5px] border-primary bg-accent px-2 py-0.5 font-figures text-xs font-semibold tracking-wider text-accent-foreground uppercase">
                  Paid
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 border-b py-3 text-xs text-muted-foreground">
                <span>
                  Bill to{' '}
                  <strong className="font-medium text-foreground">
                    Northwind Studio
                  </strong>
                </span>
                <span className="font-figures">Due Dec 4, 2026</span>
              </div>

              <ul className="divide-y py-2 text-sm">
                {sampleLines.map((line) => (
                  <li
                    key={line.description}
                    className="flex items-center justify-between gap-4 py-2.5"
                  >
                    <span className={line.muted ? 'text-muted-foreground' : ''}>
                      {line.description}
                    </span>
                    <span
                      className={`font-figures tabular-nums ${line.muted ? 'text-muted-foreground' : 'font-medium'}`}
                    >
                      {line.amount}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-baseline justify-between border-t border-foreground pt-3">
                <span className="font-figures text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Total
                </span>
                <span className="font-figures text-2xl font-bold tabular-nums">
                  €2,856.00
                </span>
              </div>

              {/* Mini proportional cashflow bar preview */}
              <div className="mt-5 flex flex-col gap-1.5 border-t pt-4">
                <div className="flex justify-between font-figures text-[11px] text-muted-foreground">
                  <span>DEC CASHFLOW</span>
                  <span>€10,115 BILLED</span>
                </div>
                <div className="flex h-1.5 w-full gap-0.5 bg-muted">
                  <div className="w-[24%] bg-primary" />
                  <div className="w-[48%] bg-muted-foreground/45" />
                  <div className="w-[28%] bg-destructive" />
                </div>
              </div>
            </div>
            <div className="receipt-tear bg-card brutal:hidden" />
          </div>
        </div>

        <section
          aria-label="How it works"
          className="grid divide-y border-y bg-card md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          {workflow.map((item) => (
            <div key={item.step} className="flex flex-col gap-2 p-6">
              <span className="font-figures text-xs font-semibold text-primary brutal:text-foreground">
                {item.step}
              </span>
              <h2 className="font-heading text-base font-semibold">
                {item.title}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {item.detail}
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t">
        <LegalLinks className="mx-auto max-w-5xl px-6 py-6" />
      </footer>
    </div>
  )
}
