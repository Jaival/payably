import { db } from '@/db'
import { dailyCount } from '@/db/schema'
import { today } from '@/lib/dates'
import { and, lt, sql, TransactionRollbackError } from 'drizzle-orm'

export type DailyLimit = { key: string; max: number; everyMs?: number }

// Counts one use towards every limit given. Returns false, and counts
// nothing, when one of them is reached. Pass limits in a fixed order, so two
// uses counted at once never wait for each other.
export async function countUse(limits: DailyLimit[], now = new Date()) {
  await db.delete(dailyCount).where(lt(dailyCount.day, today('UTC')))

  try {
    await db.transaction(async (tx) => {
      for (const { key, max, everyMs } of limits) {
        const [counted] = await tx
          .insert(dailyCount)
          .values({ key, day: today('UTC', now), count: 1, updatedAt: now })
          .onConflictDoUpdate({
            target: [dailyCount.key, dailyCount.day],
            set: { count: sql`${dailyCount.count} + 1`, updatedAt: now },
            setWhere: and(
              lt(dailyCount.count, max),
              everyMs
                ? lt(dailyCount.updatedAt, new Date(now.getTime() - everyMs))
                : undefined,
            ),
          })
          .returning({ count: dailyCount.count })
        if (!counted) tx.rollback()
      }
    })
    return true
  } catch (error) {
    if (error instanceof TransactionRollbackError) return false
    throw error
  }
}
