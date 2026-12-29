import { expect, signUp, test } from './fixtures'

test('signed out, a wrong address leads to the home page or sign-in', async ({
  page,
}) => {
  const response = await page.goto('/invoces/overdue?q=Secret')
  expect(response?.status()).toBe(404)

  await expect(page).toHaveTitle('Page not found · Payably')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'There’s no page at this address.',
    }),
  ).toBeVisible()
  const main = page.getByRole('main')
  await expect(
    main.getByText('/invoces/overdue', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/sign-in',
  )

  await main.getByRole('link', { name: 'Go to the home page' }).click()
  await expect(page).toHaveURL('/')
})

test('a broken invoice link sends the client to the sender, not to sign-in', async ({
  page,
}) => {
  const response = await page.goto('/i/not-a-real-token')
  expect(response?.status()).toBe(404)

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'This invoice link doesn’t work.',
    }),
  ).toBeVisible()
  await expect(page.getByText('ask the sender for a new one')).toBeVisible()
  await expect(page.getByRole('link', { name: /sign/i })).toHaveCount(0)
})

test('signed in, a 404 is a ledger page that leads back to work', async ({
  page,
}) => {
  await signUp(page)

  // A missing record keeps the app around it.
  for (const [path, heading] of [
    ['/invoices/not-a-uuid', 'We can’t find this invoice.'],
    ['/clients/not-a-uuid', 'We can’t find this client.'],
  ]) {
    expect((await page.goto(path))?.status()).toBe(404)
    await expect(
      page.getByRole('heading', { level: 1, name: heading }),
    ).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  }

  expect((await page.goto('/nowhere'))?.status()).toBe(404)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'There’s no page at this address.',
    }),
  ).toBeVisible()
  const entries = page.getByRole('main').getByRole('listitem')
  await expect(entries).toHaveCount(5)
  await expect(entries.nth(2)).toContainText('/nowhere')

  await entries.getByRole('link', { name: 'Invoices' }).click()
  await expect(page).toHaveURL('/invoices')
})
