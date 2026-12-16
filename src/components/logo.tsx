import type { SVGProps } from 'react'

// The Payably mark: a frameless torn receipt slip that follows the active
// palette (Teal, Petrol, Ink) and gains an ink outline in Brutal Carbon.
// Keep the geometry in sync with src/app/icon.svg.
export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden {...props}>
      <path
        className="fill-primary brutal:stroke-foreground brutal:stroke-[4]"
        d="M12 6h40v50l-6.67-5-6.66 5-6.67-5-6.67 5-6.66-5L12 56z"
      />
      <rect
        x="21"
        y="14"
        width="22"
        height="3.5"
        className="fill-primary-foreground opacity-50"
      />
      <path
        d="M22 30l7 7 14-14"
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="6.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  )
}
