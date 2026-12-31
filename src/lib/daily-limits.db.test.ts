import { db } from '@/db'
import { dailyCount } from '@/db/schema'
import {
  countExport,
  countLogoUpload,
  countPdf,
  countPublicPdf,
} from '@/lib/daily-limits'
import { like } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { afterAll, expect, it } from 'vitest'

const [one, other] = [randomUUID(), randomUUID()]

afterAll(async () => {
  for (const id of [one, other]) {
    await db.delete(dailyCount).where(like(dailyCount.key, `%${id}`))
  }
  await db.$client.end()
})

it.each([
  ['logo uploads', countLogoUpload, 20],
  ['exports', countExport, 20],
  ['PDFs', countPdf, 300],
  ['public PDFs', countPublicPdf, 50],
])('limits %s a day, each on its own', async (_, count, max) => {
  const results = await Promise.all(
    Array.from({ length: max + 5 }, () => count(one)),
  )
  expect(results.filter(Boolean)).toHaveLength(max)
  expect(await count(other)).toBe(true)
})
