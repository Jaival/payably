import { countUse, type DailyLimit } from '@/lib/daily-counts'
import { emailLimits } from '@/lib/email/limits'
import { createHash } from 'node:crypto'

// What an email is sent as, which decides the limits it counts towards.
export type SentAs =
  | { type: 'account' }
  | { type: 'invoice'; organizationId: string }
  | { type: 'reminder' }

function limitsFor(to: string, sentAs: SentAs): DailyLimit[] {
  const address = createHash('sha256').update(to.toLowerCase()).digest('hex')
  const toClients = { key: 'to-clients', max: emailLimits.toClients }
  switch (sentAs.type) {
    case 'account':
      return [
        {
          key: `account:${address}`,
          max: emailLimits.accountPerAddress,
          everyMs: emailLimits.accountEveryMs,
        },
      ]
    case 'invoice':
      return [
        { key: `invoice-to:${address}`, max: emailLimits.invoicesPerAddress },
        {
          key: `invoice-from:${sentAs.organizationId}`,
          max: emailLimits.invoicesPerBusiness,
        },
        toClients,
      ]
    case 'reminder':
      return [toClients]
  }
}

// Counts an email towards its limits before it is sent. Returns false, and
// counts nothing, when one of them is reached.
export const countEmail = (to: string, sentAs: SentAs, now?: Date) =>
  countUse(limitsFor(to, sentAs), now)
