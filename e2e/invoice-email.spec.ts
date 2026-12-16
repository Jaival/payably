import type { Page } from '@playwright/test'
import { expect, signUp, test } from './fixtures'
import { linkFromEmail } from './outbox'

const line = (page: Page, n: number) =>
  page.getByRole('group', { name: `Line ${n}` })

async function fillLine(
  page: Page,
  n: number,
  values: {
    description: string
    quantity: string
    unitPrice: string
    taxRate?: string
    discountRate?: string
  },
) {
  const group = line(page, n)
  await group.getByLabel('Description').fill(values.description)
  await group.getByLabel('Quantity').fill(values.quantity)
  await group.getByLabel('Unit price').fill(values.unitPrice)
  if (values.taxRate !== undefined) {
    await group.getByLabel('Tax %').fill(values.taxRate)
  }
  if (values.discountRate !== undefined) {
    await group.getByLabel('Discount %').fill(values.discountRate)
  }
}

test('email a sent invoice again, to the client’s current address', async ({
  page,
}) => {
  await signUp(page)

  await page.goto('/clients/new')
  await page.getByLabel('Name').fill('Lovelace Ltd')
  await page.getByRole('button', { name: 'Add client' }).click()
  await expect(page).toHaveURL('/clients')

  await page.goto('/invoices/new')
  await fillLine(page, 1, {
    description: 'Audit',
    quantity: '1',
    unitPrice: '50',
  })
  await page.getByRole('button', { name: 'Mark as sent' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Mark as sent' })
    .click()
  await expect(page.getByText('INV-0001 marked as sent')).toBeVisible()
  await expect(page).toHaveURL(/\/invoices\/[0-9a-f-]{36}$/)
  const invoiceUrl = page.url()

  await page.getByRole('button', { name: 'Email invoice' }).click()
  await expect(
    page.getByText('Add an email address to this client first.'),
  ).toBeVisible()

  const clientEmail = `client-${crypto.randomUUID()}@example.com`
  await page.goto('/clients')
  await page.getByRole('link', { name: 'Lovelace Ltd' }).click()
  await page.getByLabel('Email').fill(clientEmail)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL('/clients')

  await page.goto(invoiceUrl)
  await page.getByRole('button', { name: 'Email invoice' }).click()
  await expect(
    page
      .getByRole('region', { name: /Notifications/ })
      .getByText(`Emailed to ${clientEmail}`),
  ).toBeVisible()

  const link = await linkFromEmail(clientEmail, /^Invoice INV-0001 from /)
  expect(link).toMatch(/\/i\/[\w-]{32}$/)

  await expect(
    page.getByRole('region', { name: 'Activity' }).getByRole('listitem'),
  ).toContainText(['Sent', `Emailed to ${clientEmail}`])
})
