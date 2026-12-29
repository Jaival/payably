import { PageTitle } from '@/components/app/page-title'
import {
  CashflowBar,
  type CashflowRow,
} from '@/components/invoices/cashflow-bar'
import { InvoiceCards } from '@/components/invoices/invoice-cards'
import { InvoiceStatusBadge } from '@/components/invoices/invoice-status'
import { MoneyStat } from '@/components/invoices/money-stat'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { userAppearance } from '@/lib/appearance'
import { formatMonth } from '@/lib/dates'
import { listHref, parseListOptions, type ListView } from '@/lib/invoices/list'
import {
  countInvoicesByStatus,
  listInvoices,
  outstandingTotals,
  paidThisMonth,
} from '@/lib/invoices/queries'
import { displayStatus, dueLabel } from '@/lib/invoices/status'
import { formatMoney } from '@/lib/money'
import {
  businessToday,
  getActiveOrganization,
  getBusinessProfile,
} from '@/lib/organization'
import { requireOrganizationId, requireSession } from '@/lib/session'
import { cn } from 'cn'
import { ArrowRight, FileText, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Dashboard' }

// The invoice list's tab behind a figure.
const tabHref = (view: ListView) => listHref(parseListOptions({}), { view })

const NOTHING = 'Nothing'

export default async function DashboardPage() {
  const [{ user }, organizationId] = await Promise.all([
    requireSession(),
    requireOrganizationId(),
  ])
  const appearance = userAppearance(user)
  const today = await businessToday(organizationId)
  const [activeOrganization, profile, counts, owed, paid, recentOpen] =
    await Promise.all([
      getActiveOrganization(organizationId),
      getBusinessProfile(organizationId),
      countInvoicesByStatus(organizationId, today),
      outstandingTotals(organizationId, today),
      paidThisMonth(organizationId, today),
      listInvoices(organizationId, today, {
        statuses: ['overdue', 'sent', 'partially_paid'],
        sort: 'due',
        dir: 'asc',
        limit: 5,
      }),
    ])
  const hasInvoices = Object.values(counts).some((n) => n > 0)
  const totalCount = Object.values(counts).reduce((sum, n) => sum + n, 0)
  const overdueCount = counts.overdue ?? 0
  const awaitingCount = (counts.sent ?? 0) + (counts.partially_paid ?? 0)

  const cashflowRows = buildCashflowRows(owed, paid)
  const outstandingAmounts = owed.map((row) => ({
    currency: row.currency,
    amount: row.outstanding,
  }))
  const overdueAmounts = owed.map((row) => ({
    currency: row.currency,
    amount: row.overdue,
  }))
  const paidAmounts = paid.map((row) => ({
    currency: row.currency,
    amount: row.paid,
  }))

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b pb-4 brutal:border-b-2">
        <div className="flex flex-col gap-1">
          <PageTitle>Welcome, {user.name}</PageTitle>
          {/* The business, and the month "Paid this month" is about. */}
          <p className="text-sm text-muted-foreground">
            {activeOrganization && <>{activeOrganization.name} · </>}
            {formatMonth(today)}
            {hasInvoices && (
              <>
                {' · '}
                <span className="font-figures">
                  {overdueCount > 0
                    ? `${overdueCount} overdue`
                    : 'none overdue'}
                  {awaitingCount > 0 && `, ${awaitingCount} awaiting`}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasInvoices && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/invoices?status=all">
                All {totalCount} invoices
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {!profile && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Set up your business profile</CardTitle>
            <CardDescription>
              Add your business name, address and currency. They appear on every
              invoice you send.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild>
              <Link href="/settings/business">Set up profile</Link>
            </Button>
          </CardFooter>
        </Card>
      )}

      {hasInvoices ? (
        <>
          {appearance.style === 'brutal' ? (
            <div className="flex flex-col gap-3 sm:max-w-4xl">
              <dl
                aria-label="Totals"
                className="grid items-start gap-3 sm:grid-cols-3"
              >
                <MoneyStat
                  title="Outstanding"
                  href={tabHref('open')}
                  amounts={outstandingAmounts}
                />
                <MoneyStat
                  title="Overdue"
                  tone="overdue"
                  href={tabHref('overdue')}
                  amounts={overdueAmounts}
                />
                <MoneyStat
                  title="Paid this month"
                  tone="paid"
                  href={tabHref('paid')}
                  amounts={paidAmounts}
                />
              </dl>
              <CashflowBar rows={cashflowRows} variant="open" />
            </div>
          ) : appearance.style === 'split' ? (
            /* Mix C (Split): open 9px Cashflow Bar above an unboxed inline totals strip. */
            <section
              aria-label="Cashflow"
              className="flex flex-col gap-4 sm:max-w-4xl"
            >
              <CashflowBar rows={cashflowRows} variant="open" />
              <dl
                aria-label="Totals"
                className="grid items-start gap-4 border-b pb-4 sm:grid-cols-3"
              >
                <LedgerStat
                  title="Outstanding"
                  href={tabHref('open')}
                  dotClass="bg-muted-foreground/50"
                  amounts={outstandingAmounts}
                  open
                />
                <LedgerStat
                  title="Overdue"
                  href={tabHref('overdue')}
                  dotClass="bg-destructive"
                  toneClass="text-destructive"
                  amounts={overdueAmounts}
                  open
                />
                <LedgerStat
                  title="Paid this month"
                  href={tabHref('paid')}
                  dotClass="bg-primary"
                  toneClass="text-primary"
                  amounts={paidAmounts}
                  open
                />
              </dl>
            </section>
          ) : (
            /* Mix A (Ledger, default): ruled 3-column strip + embedded 6px Cashflow Bar. */
            <section
              aria-label="Cashflow"
              className="border-y bg-card sm:max-w-4xl"
            >
              <dl
                aria-label="Totals"
                className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0"
              >
                <LedgerStat
                  title="Outstanding"
                  href={tabHref('open')}
                  dotClass="bg-muted-foreground/50"
                  amounts={outstandingAmounts}
                />
                <LedgerStat
                  title="Overdue"
                  href={tabHref('overdue')}
                  dotClass="bg-destructive"
                  toneClass="text-destructive"
                  amounts={overdueAmounts}
                />
                <LedgerStat
                  title="Paid this month"
                  href={tabHref('paid')}
                  dotClass="bg-primary"
                  toneClass="text-primary"
                  amounts={paidAmounts}
                />
              </dl>
              <CashflowBar rows={cashflowRows} variant="embedded" />
            </section>
          )}

          {/* Actionable register right on the dashboard: overdue first, then soonest due. */}
          <section
            aria-label="Open register"
            className="flex flex-col gap-3 sm:max-w-4xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Open &amp; overdue
              </h2>
              <Link
                href="/invoices"
                className="text-xs font-medium text-primary hover:underline brutal:text-foreground brutal:underline brutal:decoration-2"
              >
                Open register →
              </Link>
            </div>
            {recentOpen.length > 0 ? (
              <>
                <InvoiceCards
                  invoices={recentOpen}
                  today={today}
                  className="sm:hidden"
                />
                <div className="hidden border-y bg-card sm:block brutal:panel">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Number</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentOpen.map((invoice) => {
                        const status = displayStatus(invoice, today)
                        return (
                          <TableRow key={invoice.id}>
                            <TableCell className="font-figures font-medium">
                              <Link
                                href={`/invoices/${invoice.id}`}
                                className="hover:underline"
                              >
                                {invoice.number ?? 'Draft'}
                              </Link>
                            </TableCell>
                            <TableCell>{invoice.clientName}</TableCell>
                            <TableCell
                              className={cn(
                                'font-figures text-xs',
                                status === 'overdue'
                                  ? 'font-medium text-destructive'
                                  : 'text-muted-foreground',
                              )}
                            >
                              {dueLabel(invoice, today) ?? '—'}
                            </TableCell>
                            <TableCell className="text-right font-figures font-medium tabular-nums">
                              {formatMoney(invoice.total, invoice.currency)}
                            </TableCell>
                            <TableCell className="text-right">
                              <InvoiceStatusBadge status={status} />
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : (
              <p className="border-y bg-card px-4 py-5 text-sm text-muted-foreground">
                All caught up — nothing open or overdue right now.
              </p>
            )}
          </section>
        </>
      ) : (
        <Empty className="max-w-xl flex-none panel py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>Nothing to add up yet</EmptyTitle>
            <EmptyDescription>
              Send your first invoice, and what you’re owed, what’s overdue and
              what you’ve been paid this month show up here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/invoices/new">
                <Plus data-icon="inline-start" />
                Create first invoice
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </>
  )
}

function LedgerStat({
  title,
  href,
  dotClass,
  toneClass,
  amounts,
  open,
}: {
  title: string
  href: string
  dotClass: string
  toneClass?: string
  amounts: { currency: string; amount: number }[]
  open?: boolean
}) {
  const shown = amounts.filter((row) => row.amount > 0)
  return (
    <div
      className={cn(
        'relative transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
        open ? 'py-1' : 'p-4 hover:bg-muted/40',
      )}
    >
      <dt className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        <Link
          href={href}
          className="inline-flex items-center gap-2 outline-none after:absolute after:inset-0"
        >
          <span aria-hidden className={cn('size-2 shrink-0', dotClass)} />
          {title}
        </Link>
        <ArrowRight aria-hidden className="size-3.5 opacity-75" />
      </dt>
      <dd
        className={cn(
          'mt-1.5 font-figures text-xl font-semibold tabular-nums',
          shown.length > 0 && toneClass,
        )}
      >
        {shown.length > 0
          ? shown.map((row) => (
              <span key={row.currency} className="block">
                {formatMoney(row.amount, row.currency)}
              </span>
            ))
          : NOTHING}
      </dd>
    </div>
  )
}

function buildCashflowRows(
  owed: Awaited<ReturnType<typeof outstandingTotals>>,
  paid: Awaited<ReturnType<typeof paidThisMonth>>,
): CashflowRow[] {
  const byCurrency = new Map<string, CashflowRow>()
  for (const row of owed) {
    byCurrency.set(row.currency, {
      currency: row.currency,
      paid: 0,
      awaiting: Math.max(0, row.outstanding - row.overdue),
      overdue: row.overdue,
    })
  }
  for (const row of paid) {
    const existing = byCurrency.get(row.currency)
    if (existing) existing.paid += row.paid
    else {
      byCurrency.set(row.currency, {
        currency: row.currency,
        paid: row.paid,
        awaiting: 0,
        overdue: 0,
      })
    }
  }
  return [...byCurrency.values()].sort((a, b) =>
    a.currency.localeCompare(b.currency),
  )
}
