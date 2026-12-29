import { expect, signUp, test } from './fixtures'
import { businessOf, seedClient, seedInvoice, seedPayment } from './seed'

test('the dashboard adds up what’s owed and paid, per currency', async ({
  page,
}) => {
  const business = await businessOf(await signUp(page))

  // A new account has nothing to add up yet.
  await expect(page.getByText('Nothing to add up yet')).toBeVisible()
  await expect(page.getByRole('link', { name: 'New invoice' })).toBeVisible()

  const client = await seedClient(business, 'Ada Analytics')
  // $300 overdue, $100 of it paid today.
  const late = await seedInvoice(business, client, 30000, {
    issueDate: '2026-01-01',
    dueDate: '2026-01-31',
  })
  await seedPayment(business, late, 10000)
  // €200 not due yet, and €50 paid in full today.
  await seedInvoice(business, client, 20000, { currency: 'EUR' })
  const paid = await seedInvoice(business, client, 5000, { currency: 'EUR' })
  await seedPayment(business, paid, 5000)
  // Drafts aren't owed.
  await seedInvoice(business, client, 99900, { draft: true })

  await page.reload()
  const totals = page.getByRole('definition')
  const figure = (name: string) =>
    page.getByRole('term').filter({ hasText: name })
  // Each currency on its own line, in code order, never added together.
  await expect(totals).toHaveText([
    '€200.00$200.00',
    '$200.00',
    '€50.00$100.00',
  ])

  // Each figure opens the matching tab of the invoice list.
  await figure('Outstanding').getByRole('link').click()
  await expect(page).toHaveURL('/invoices')
  await page.goBack()
  await figure('Overdue').getByRole('link').click()
  await expect(page).toHaveURL('/invoices?status=overdue')
  await page.goBack()
  await figure('Paid this month').getByRole('link').click()
  await expect(page).toHaveURL('/invoices?status=paid')
})

test('a Brutal total keeps its status color when hovered', async ({ page }) => {
  const business = await businessOf(await signUp(page))
  const client = await seedClient(business, 'Ada Analytics')
  await seedInvoice(business, client, 30000, {
    issueDate: '2026-01-01',
    dueDate: '2026-01-31',
  })
  await page.goto('/settings/appearance')
  await page.getByRole('radio', { name: 'Brutal' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-style', 'brutal')

  await page.goto('/dashboard')
  const box = page
    .getByRole('term')
    .filter({ hasText: 'Overdue' })
    .locator('xpath=..')
  // Its text is dark in dark mode too, so it needs the bright fill behind it.
  await box.hover()
  await expect(box).toHaveCSS('translate', '2px 2px')
  // Wait out the color fade, or the resting color would pass.
  await box.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  )
  await expect(box).toHaveCSS('background-color', 'rgb(255, 77, 46)')
})
