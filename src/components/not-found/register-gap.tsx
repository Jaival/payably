import { InvoiceStatusBadge } from '@/components/invoices/invoice-status'
import { NotFoundHeading } from '@/components/not-found/not-found-heading'
import { RequestedPath } from '@/components/not-found/requested-path'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

type Entry = { number: string; title: string; detail: string; href: string }

const before: Entry[] = [
  {
    number: '0402',
    title: 'Dashboard',
    detail: 'Who owes you, and who’s late',
    href: '/dashboard',
  },
  {
    number: '0403',
    title: 'Invoices',
    detail: 'Every draft, sent and paid invoice',
    href: '/invoices',
  },
]

const after: Entry[] = [
  {
    number: '0405',
    title: 'Clients',
    detail: 'The people you bill',
    href: '/clients',
  },
  {
    number: '0406',
    title: 'Settings',
    detail: 'Your business and style',
    href: '/settings',
  },
]

// A signed-in user's 404: a page of the ledger where entry 0404 is missing.
// Its space is struck out with the Z bookkeepers draw through blank lines,
// so nothing can be added later. The entries around it lead back to work.
export function RegisterGap(heading: { title: string; lead: string }) {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-3.5">
        <NotFoundHeading {...heading} />
      </div>
      <ol className="@container divide-y border-y bg-card brutal:panel">
        {before.map((entry) => (
          <EntryRow key={entry.href} {...entry} />
        ))}
        <li className="-mt-px grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 border-y border-foreground px-4 py-6 @2xl:gap-x-10 brutal:border-y-2">
          <span className="-ml-[0.04em] font-figures text-[84px] leading-[0.86] font-medium tracking-[-0.06em] @2xl:text-[148px]">
            0404
          </span>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
            className="h-[68px] w-full overflow-visible fill-none stroke-destructive stroke-[2.5] motion-safe:animate-[strike-out_600ms_cubic-bezier(0.6,0,0.2,1)_both] @2xl:h-28 brutal:stroke-4"
          >
            <path
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M0 6H100L0 94H100"
            />
          </svg>
          <div className="col-span-full flex flex-col items-start gap-2.5 @2xl:flex-row @2xl:items-center @2xl:gap-4">
            {/* The loudest stamp, for the one thing wrong here. */}
            <InvoiceStatusBadge status="overdue" label="Not found" />
            <RequestedPath />
          </div>
        </li>
        {after.map((entry) => (
          <EntryRow key={entry.href} {...entry} />
        ))}
      </ol>
    </div>
  )
}

function EntryRow({ number, title, detail, href }: Entry) {
  return (
    <li>
      <Link
        href={href}
        className="group grid min-h-13 grid-cols-[3.25rem_1fr_1.25rem] items-center gap-x-3 gap-y-0.5 px-4 py-3 -outline-offset-4 outline-ring hover:bg-muted/50 focus-visible:outline-2 @2xl:grid-cols-[6rem_12.5rem_1fr_1.5rem] @2xl:gap-x-4 brutal:hover:bg-accent brutal:hover:text-accent-foreground"
      >
        <span
          aria-hidden
          className="font-figures text-sm text-muted-foreground tabular-nums brutal:group-hover:text-accent-foreground"
        >
          {number}
        </span>
        <span className="font-semibold underline-offset-4 group-hover:underline">
          {title}
        </span>
        <span className="col-start-2 row-start-2 text-sm text-muted-foreground @2xl:col-start-3 @2xl:row-start-1 @2xl:text-base brutal:group-hover:text-accent-foreground">
          {detail}
        </span>
        <ArrowRight
          aria-hidden
          className="col-start-3 row-start-1 size-4 justify-self-end transition-transform duration-150 ease-out motion-safe:group-hover:translate-x-1 @2xl:col-start-4"
        />
      </Link>
    </li>
  )
}
