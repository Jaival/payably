import { db } from '@/db'
import { dailyCount } from '@/db/schema'
import { countEmail, type SentAs } from '@/lib/email/counts'
import { emailLimits } from '@/lib/email/limits'
import { randomUUID } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { afterAll, expect, it } from 'vitest'

// Each test counts on a day of its own, far from today's real counts.
const days = ['2101-01-01', '2101-01-02', '2101-01-03', '2101-01-04']
const at = (day: string, time = '12:00:00') => new Date(`${day}T${time}Z`)

afterAll(async () => {
  await db.delete(dailyCount).where(inArray(dailyCount.day, days))
  await db.$client.end()
})

const account: SentAs = { type: 'account' }
const invoiceFrom = (organizationId: string): SentAs => ({
  type: 'invoice',
  organizationId,
})
const someone = () => `${randomUUID()}@example.com`

// How many of `tries` emails sent at once are allowed.
async function allowed(tries: number, send: () => Promise<boolean>) {
  const results = await Promise.all(Array.from({ length: tries }, send))
  return results.filter(Boolean).length
}

it('allows an address one account email a minute, and five a day', async () => {
  const [day] = days
  const to = someone()
  expect(await allowed(5, () => countEmail(to, account, at(day)))).toBe(1)
  expect(await countEmail(to, account, at(day, '12:00:59'))).toBe(false)
  // The same address, however it is typed.
  expect(await countEmail(to.toUpperCase(), account, at(day))).toBe(false)
  for (const minute of ['02', '04', '06', '08']) {
    expect(await countEmail(to, account, at(day, `12:${minute}:00`))).toBe(true)
  }
  expect(await countEmail(to, account, at(day, '13:00:00'))).toBe(false)
  expect(await countEmail(someone(), account, at(day))).toBe(true)
})

it('limits invoices per address and per business', async () => {
  const day = at(days[1])
  const [one, other] = [randomUUID(), randomUUID()]
  const to = someone()
  expect(await allowed(5, () => countEmail(to, invoiceFrom(one), day))).toBe(
    emailLimits.invoicesPerAddress,
  )
  // Another business can't add to it.
  expect(await countEmail(to, invoiceFrom(other), day)).toBe(false)
  // Refused emails didn't count, so exactly the rest is left.
  expect(
    await allowed(25, () => countEmail(someone(), invoiceFrom(one), day)),
  ).toBe(emailLimits.invoicesPerBusiness - emailLimits.invoicesPerAddress)
  expect(await countEmail(someone(), invoiceFrom(other), day)).toBe(true)
})

it('keeps the last emails of the day for accounts', async () => {
  const [, , day, nextDay] = days
  await db.insert(dailyCount).values({
    key: 'to-clients',
    day,
    count: emailLimits.toClients - 1,
  })
  const reminder: SentAs = { type: 'reminder' }
  expect(await allowed(3, () => countEmail(someone(), reminder, at(day)))).toBe(
    1,
  )
  expect(await countEmail(someone(), invoiceFrom(randomUUID()), at(day))).toBe(
    false,
  )
  expect(await countEmail(someone(), account, at(day))).toBe(true)
  expect(await countEmail(someone(), reminder, at(nextDay))).toBe(true)
})

it('stores no address, and clears the counts of past days', async () => {
  const key = `test:${randomUUID()}`
  await db.insert(dailyCount).values({ key, day: '2020-01-01', count: 1 })
  const to = someone()
  await countEmail(to, account, at(days[3]))
  const rows = await db.select().from(dailyCount)
  expect(rows.some((row) => row.key === key)).toBe(false)
  expect(JSON.stringify(rows)).not.toContain(to)
  await db.delete(dailyCount).where(eq(dailyCount.key, key))
})
