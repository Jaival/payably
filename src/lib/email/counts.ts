import { db } from '@/db'
import { emailCount } from '@/db/schema'
import { today } from '@/lib/dates'
import { emailLimits } from '@/lib/email/limits'
import { and, lt, sql, TransactionRollbackError } from 'drizzle-orm'
import { createHash } from 'node:crypto'

// What an email is sent as, which decides the limits it counts towards.
export type SentAs =
  | { type: 'account' }
  | { type: 'invoice'; organizationId: string }
  | { type: 'reminder' }

type Limit = { key: string; max: number; everyMs?: number }

// In a fixed order, so two emails counted at once never wait for each other.
function limitsFor(to: string, sentAs: SentAs): Limit[] {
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
export async function countEmail(to: string, sentAs: SentAs, now = new Date()) {
  await db.delete(emailCount).where(lt(emailCount.day, today('UTC')))

  try {
    await db.transaction(async (tx) => {
      for (const { key, max, everyMs } of limitsFor(to, sentAs)) {
        const [counted] = await tx
          .insert(emailCount)
          .values({ key, day: today('UTC', now), count: 1, updatedAt: now })
          .onConflictDoUpdate({
            target: [emailCount.key, emailCount.day],
            set: { count: sql`${emailCount.count} + 1`, updatedAt: now },
            setWhere: and(
              lt(emailCount.count, max),
              everyMs
                ? lt(emailCount.updatedAt, new Date(now.getTime() - everyMs))
                : undefined,
            ),
          })
          .returning({ count: emailCount.count })
        if (!counted) tx.rollback()
      }
    })
    return true
  } catch (error) {
    if (error instanceof TransactionRollbackError) return false
    throw error
  }
}
