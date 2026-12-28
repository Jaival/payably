import type { APIRequestContext } from '@playwright/test'
import { addDays, today } from '@/lib/dates'
import { updateClient } from '@/lib/clients/queries'
import { cronSecret } from './cron'
import { expect, signUp, test } from './fixtures'
import { emailsTo } from './outbox'
import { businessOf, seedClient, seedInvoice, seedSentAt } from './seed'

// The seeds date invoices in UTC, and the settings form suggests the
// browser's time zone for the business.
test.use({ timezoneId: 'UTC' })

const runJob = (request: APIRequestContext, secret?: string) =>
  request.get('/api/cron/reminders', {
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  })

test('the reminder job is closed without its secret', async ({ request }) => {
  expect((await runJob(request)).status()).toBe(401)
  expect((await runJob(request, 'not-the-secret')).status()).toBe(401)
})

test('an overdue invoice is reminded once, and a paused one never', async ({
  page,
  request,
}) => {
  const organizationId = await businessOf(await signUp(page))

  await page.goto('/settings/business')
  const reminders = page.getByRole('group', { name: 'Payment reminders' })
  await expect(reminders.getByRole('checkbox', { checked: true })).toHaveCount(
    0,
  )
  await reminders.getByLabel('7 days after the due date').check()
  await page.getByLabel('Business name').fill('Acme')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Business profile saved')).toBeVisible()
  await page.reload()
  await expect(reminders.getByLabel('7 days after the due date')).toBeChecked()
  await expect(reminders.getByRole('checkbox', { checked: true })).toHaveCount(
    1,
  )

  // Two clients, each with an invoice due a week ago.
  const overdueInvoice = async (name: string) => {
    const email = `client-${crypto.randomUUID()}@example.com`
    const clientId = await seedClient(organizationId, name)
    await updateClient(organizationId, clientId, {
      name,
      email,
      taxId: null,
      addressLine1: null,
      addressLine2: null,
      city: null,
      region: null,
      postalCode: null,
      country: null,
      notes: null,
    })
    const id = await seedInvoice(organizationId, clientId, 5000, {
      issueDate: addDays(today(), -21),
      dueDate: addDays(today(), -7),
    })
    await seedSentAt(id, addDays(today(), -21))
    return { id, email }
  }
  const reminded = await overdueInvoice('Lovelace Ltd')
  const paused = await overdueInvoice('Babbage & Co')

  await page.goto(`/invoices/${paused.id}`)
  await page.getByRole('button', { name: 'Pause reminders' }).click()
  await expect(page.getByText('Reminders paused')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Resume reminders' }),
  ).toBeVisible()

  for (let run = 0; run < 2; run++) {
    expect((await runJob(request, cronSecret)).status()).toBe(200)
  }

  const emails = await emailsTo(reminded.email)
  expect(emails.map((email) => email.subject)).toEqual([
    'Invoice INV-0001 from Acme is overdue',
  ])
  expect(emails[0].text).toMatch(/\/i\/[\w-]{32}/)
  expect(await emailsTo(paused.email)).toEqual([])

  const activity = page
    .getByRole('region', { name: 'Activity' })
    .getByRole('listitem')
  await page.goto(`/invoices/${reminded.id}`)
  await expect(activity).toHaveCount(2)
  await expect(activity.last()).toContainText(
    `Reminder emailed to ${reminded.email} (7 days after the due date)`,
  )

  // Resumed, the next run sends it.
  await page.goto(`/invoices/${paused.id}`)
  await expect(activity).toHaveCount(1)
  await page.getByRole('button', { name: 'Resume reminders' }).click()
  await expect(page.getByText('Reminders resumed')).toBeVisible()
  await runJob(request, cronSecret)
  expect(await emailsTo(paused.email)).toHaveLength(1)
})
