'use client'

import { usePathname } from 'next/navigation'

// The address that led nowhere, so a typo is easy to spot. Without the
// query string, which can hold a search for a client.
export function RequestedPath() {
  return (
    <span className="line-clamp-2 font-figures text-sm wrap-anywhere text-muted-foreground">
      {usePathname()}
    </span>
  )
}
