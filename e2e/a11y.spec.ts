import { expect, signUp, test } from './fixtures'

test('the main menu is a landmark, and a skip link leads to the page', async ({
  page,
}) => {
  await signUp(page)

  const menu = page.getByRole('navigation', { name: 'Main' })
  for (const name of ['Dashboard', 'Invoices', 'Clients', 'Settings']) {
    await expect(menu.getByRole('link', { name })).toBeVisible()
  }

  // The first Tab stop on a fresh page.
  await page.goto('/invoices')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
})
