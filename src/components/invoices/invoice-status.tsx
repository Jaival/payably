import { Badge } from '@/components/ui/badge'
import type { DisplayStatus } from '@/lib/invoices/status'
import { cn } from 'cn'

const labels: Record<DisplayStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  overdue: 'Overdue',
  partially_paid: 'Part paid',
  paid: 'Paid',
  void: 'Void',
}

// Ledger (Clean) renders statuses as crisp uppercase monospace rubber stamps.
const ledgerStamps: Record<DisplayStatus, string> = {
  draft: 'border-border bg-transparent text-muted-foreground',
  sent: 'border-foreground/45 bg-transparent text-foreground',
  overdue: 'border-destructive bg-transparent text-destructive',
  partially_paid: 'border-dashed border-primary bg-transparent text-primary',
  paid: 'border-primary bg-accent text-accent-foreground',
  void: 'border-border bg-transparent text-muted-foreground line-through',
}

// Split (Mix C) uses high-contrast filled badges for instant color scanning.
const splitFills: Record<DisplayStatus, string> = {
  draft: 'split:border-border split:bg-transparent split:text-muted-foreground',
  sent: 'split:border-transparent split:bg-muted split:text-foreground',
  overdue:
    'split:border-transparent split:bg-destructive split:text-destructive-foreground',
  partially_paid:
    'split:border-solid split:border-primary split:bg-transparent split:text-primary',
  paid: 'split:border-transparent split:bg-primary split:text-primary-foreground',
  void: 'split:border-border split:bg-transparent split:text-muted-foreground',
}

// Brutal (Carbon) gives every status its own loud color, all with dark ink.
const brutalColors: Record<DisplayStatus, string> = {
  draft:
    'brutal:border-foreground brutal:bg-status-draft brutal:text-status-foreground',
  sent: 'brutal:border-foreground brutal:bg-status-sent brutal:text-status-foreground',
  overdue:
    'brutal:border-foreground brutal:bg-status-overdue brutal:text-status-foreground',
  // Half sent, half paid.
  partially_paid:
    'brutal:border-solid brutal:border-foreground brutal:bg-[linear-gradient(135deg,var(--status-paid)_50%,var(--status-sent)_50%)] brutal:text-status-foreground',
  paid: 'brutal:border-foreground brutal:bg-status-paid brutal:text-status-foreground',
  void: 'brutal:border-foreground brutal:bg-card brutal:text-foreground',
}

// Loud tilts badges, every other row the other way.
const loudTilt =
  'loud:-rotate-[4deg] loud:shadow-brutal-sm loud:in-[li:nth-child(even)]:rotate-3 loud:in-[tr:nth-child(even)]:rotate-3'

// Printers drop background colors, which would leave light text on white,
// so badges print as outlines.
const printed =
  'print:border-current print:bg-transparent print:text-foreground'

export function InvoiceStatusBadge({
  status,
  label = labels[status],
}: {
  status: DisplayStatus
  label?: string
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        // Default: Ledger rubber stamp (uppercase mono, crisp ink border).
        'border-[1.5px] px-1.5 py-0.5 font-figures text-[11px] font-semibold tracking-wider uppercase',
        // Split restores sentence-case sans pills.
        'split:border split:px-2 split:font-sans split:text-xs split:font-medium split:tracking-normal split:normal-case',
        ledgerStamps[status],
        splitFills[status],
        brutalColors[status],
        loudTilt,
        printed,
      )}
    >
      {label}
    </Badge>
  )
}
