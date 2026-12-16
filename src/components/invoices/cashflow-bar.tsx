import { cn } from 'cn'

export type CashflowRow = {
  currency: string
  paid: number
  awaiting: number
  overdue: number
}

// Proportional horizontal bar showing paid vs awaiting vs overdue per currency.
// Pure CSS, zero chart overhead. Embedded flush on Ledger's ruled strip (6px)
// or open in Split (9px) and bordered in Carbon Brutal.
export function CashflowBar({
  rows,
  variant = 'embedded',
  className,
}: {
  rows: CashflowRow[]
  variant?: 'embedded' | 'open'
  className?: string
}) {
  const active = rows.filter((r) => r.paid + r.awaiting + r.overdue > 0)
  if (!active.length) return null

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {active.map((row) => {
        const total = row.paid + row.awaiting + row.overdue
        const paidPct = Math.round((row.paid / total) * 100)
        const overduePct = Math.round((row.overdue / total) * 100)
        const awaitingPct = Math.max(0, 100 - paidPct - overduePct)
        const paidWidth = (row.paid / total) * 100
        const awaitingWidth = (row.awaiting / total) * 100
        const overdueWidth = (row.overdue / total) * 100

        return (
          <div key={row.currency} className="flex flex-col gap-1">
            {active.length > 1 && (
              <span className="font-figures text-[11px] font-medium text-muted-foreground">
                {row.currency}
              </span>
            )}
            <div
              role="img"
              aria-label={`${row.currency} cashflow: ${paidPct}% paid this month, ${awaitingPct}% awaiting, ${overduePct}% overdue`}
              className={cn(
                'flex w-full overflow-hidden bg-muted',
                variant === 'embedded' ? 'h-1.5 gap-0.5' : 'h-2.5 gap-0.5',
                'brutal:h-3 brutal:gap-0 brutal:border-2 brutal:border-foreground brutal:bg-card',
              )}
            >
              {row.paid > 0 && (
                <div
                  style={{ width: `${paidWidth}%` }}
                  className="bg-primary brutal:border-r-2 brutal:border-foreground brutal:bg-status-paid last:brutal:border-r-0"
                />
              )}
              {row.awaiting > 0 && (
                <div
                  style={{ width: `${awaitingWidth}%` }}
                  className="bg-muted-foreground/45 brutal:border-r-2 brutal:border-foreground brutal:bg-status-sent last:brutal:border-r-0"
                />
              )}
              {row.overdue > 0 && (
                <div
                  style={{ width: `${overdueWidth}%` }}
                  className="bg-destructive brutal:bg-status-overdue"
                />
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
