import { expect, test } from '@playwright/test'

test('home page shows the Payably landing', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('Payably')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Know who owes you, down to the cent.',
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Create free account' }),
  ).toBeVisible()
})
