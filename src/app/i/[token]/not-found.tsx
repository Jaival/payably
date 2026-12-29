import { NotFoundShell } from '@/components/not-found/not-found-shell'
import { TornPage } from '@/components/not-found/torn-page'
import Link from 'next/link'

// A client whose invoice link is broken. They have no account and need the
// invoice, so this points them to the sender instead of to signing in.
export default function InvoiceLinkNotFound() {
  return (
    <NotFoundShell>
      <TornPage
        title="This invoice link doesn’t work."
        lead="Part of the link may be missing. Open it again from the original message, or ask the sender for a new one."
      >
        <Link href="/" className="py-2 underline underline-offset-4">
          What is Payably?
        </Link>
      </TornPage>
    </NotFoundShell>
  )
}
