import { cn } from 'cn'
import Link from 'next/link'

const links = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/impressum', label: 'Impressum' },
]

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Legal"
      className={cn('flex gap-4 text-sm text-muted-foreground', className)}
    >
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
