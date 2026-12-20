import { operator } from '@/lib/legal'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Impressum',
  description: 'Who runs Payably.',
}

// The provider details German law asks for, under the name people look for.
export default function ImpressumPage() {
  return (
    <>
      <h1>Impressum</h1>
      <p>Information about the provider, under § 5 DDG.</p>
      <address className="not-italic">
        {operator.name}
        <br />
        {operator.address}
        <br />
        {operator.country}
      </address>
      <p>
        Email: <a href={`mailto:${operator.email}`}>{operator.email}</a>
      </p>
    </>
  )
}
