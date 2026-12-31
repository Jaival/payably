import { db } from '@/db'
import { dailyCount } from '@/db/schema'

// Several runs on one day would reach the limit of emails to clients.
export default async function globalSetup() {
  await db.delete(dailyCount)
  await db.$client.end()
}
