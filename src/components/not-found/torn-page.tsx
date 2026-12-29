import { NotFoundHeading } from '@/components/not-found/not-found-heading'
import { RequestedPath } from '@/components/not-found/requested-path'

// The tear, with the teeth of the Payably mark: 40 wide and 30 deep.
const teeth = 27
const topHalf = `M20-20H1100V215${'l-20 30l-20-30'.repeat(teeth)}Z`
const lowerHalf = `M20 215${'l20 30l20-30'.repeat(teeth)}V420H20Z`
const ruledLines = 'M20 60H1100M20 120H1100M20 180H1100M20 240H1100M20 300H1100M20 360H1100' // prettier-ignore

// The 404 for everyone who isn't signed in: a sheet of ruled paper, torn in
// half. The lower half drops once, when the page opens.
export function TornPage({
  children,
  ...heading
}: {
  title: string
  lead: string
  children: React.ReactNode
}) {
  return (
    <main className="flex flex-1 flex-col gap-10 overflow-hidden px-4 pb-8 md:justify-between md:px-8 md:pb-12">
      <svg
        viewBox="20 0 1080 490"
        role="img"
        aria-label="404, on a page torn in half"
        className="mx-auto block w-full max-w-[1100px] overflow-visible"
      >
        <g className="origin-[0_230px] translate-x-[22px] translate-y-[46px] rotate-[2.4deg] motion-safe:animate-[tear-off_520ms_cubic-bezier(0.3,0,0.2,1)_both]">
          <Half id="torn-lower" outline={lowerHalf} />
        </g>
        <Half id="torn-top" outline={topHalf} />
      </svg>
      <div className="mx-auto grid w-full max-w-[1100px] items-end gap-x-12 gap-y-6 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-3">
          <NotFoundHeading {...heading} />
          <RequestedPath />
        </div>
        <div className="flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  )
}

// One half of the sheet: the whole page, cut to the half's outline.
function Half({ id, outline }: { id: string; outline: string }) {
  const sheet = `${id}-sheet`
  return (
    <>
      <defs>
        <path id={sheet} d={outline} vectorEffect="non-scaling-stroke" />
        <clipPath id={id}>
          <use href={`#${sheet}`} />
        </clipPath>
      </defs>
      {/* Brutal's hard shadow. */}
      <use
        href={`#${sheet}`}
        x="5"
        y="5"
        className="hidden fill-foreground brutal:block"
      />
      <use href={`#${sheet}`} className="fill-card" />
      <g clipPath={`url(#${id})`}>
        <path
          d={ruledLines}
          vectorEffect="non-scaling-stroke"
          className="stroke-border brutal:stroke-muted"
        />
        <text
          x="560"
          y="362"
          textAnchor="middle"
          className="fill-primary font-heading text-[400px] font-extrabold tracking-[-0.04em] [paint-order:stroke] brutal:stroke-primary-foreground brutal:stroke-10"
        >
          404
        </text>
      </g>
      <use
        href={`#${sheet}`}
        className="fill-none stroke-input stroke-[1.5] brutal:stroke-foreground brutal:stroke-2"
      />
    </>
  )
}
