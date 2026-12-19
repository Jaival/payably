import { expect, signUp, test, testPassword } from './fixtures'
import { seedUserImage } from './seed'

test('signed-out visitors are sent from settings to sign-in', async ({
  page,
}) => {
  await page.goto('/settings/profile')
  await expect(page).toHaveURL('/sign-in')
})

test('the sidebar links to settings, which opens on the profile', async ({
  page,
}) => {
  await signUp(page)
  const sidebar = page.locator('[data-sidebar="sidebar"]')

  await sidebar.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL('/settings/profile')
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveValue('Grace Hopper')
})

test('rename yourself and see it in the sidebar', async ({ page }) => {
  await signUp(page)
  await page.goto('/settings/profile')

  await page.getByLabel('Name').fill('Rear Admiral Hopper')
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByText('Profile saved')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Account menu' }),
  ).toContainText('Rear Admiral Hopper')
})

test('change password, then sign in with the new one', async ({ page }) => {
  const email = await signUp(page)
  const newPassword = 'battery-staple-horse'
  await page.goto('/settings/profile')

  await page.getByLabel('Current password').fill('not-my-password')
  await page.getByLabel('New password').fill(newPassword)
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Current password').fill(testPassword)
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('Password changed')).toBeVisible()

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(newPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/dashboard')
})

test('pick a theme on the appearance page', async ({ page }) => {
  await signUp(page)
  await page.goto('/settings/appearance')

  await page.getByRole('radio', { name: 'Light' }).click()
  await expect(page.locator('html')).toHaveClass(/light/)
  await page.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('pick the Brutal style, saved on the account', async ({ page }) => {
  await signUp(page)
  await page.goto('/settings/appearance')
  const html = page.locator('html')
  await page.getByRole('radio', { name: 'Dark' }).click()

  // Palettes color Ledger and Split; strength only applies to Brutal.
  await page.getByRole('radio', { name: 'Petrol' }).click()
  await expect(html).toHaveAttribute('data-palette', 'petrol')
  await expect(page.getByRole('radio', { name: 'Loud' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Split' }).click()
  await expect(html).toHaveAttribute('data-style', 'split')
  await expect(html).toHaveAttribute('data-palette', 'petrol')
  await expect(page.getByRole('radio', { name: 'Loud' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Brutal' }).click()
  await expect(html).toHaveAttribute('data-style', 'brutal')
  await expect(html).not.toHaveAttribute('data-palette')
  await expect(page.getByRole('radio', { name: 'Petrol' })).toBeDisabled()
  // Brutal has a dark version: dark paper, cream ink.
  await expect(html).toHaveClass(/dark/)
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(18, 18, 18)',
  )

  // The server sends it with the page, so it doesn't flash.
  const response = await page.request.get('/invoices')
  expect(await response.text()).toMatch(/<html[^>]*data-style="brutal"/)

  // Loud turns it up, with a big tilted page title.
  await expect(html).not.toHaveAttribute('data-strength')
  await page.getByRole('radio', { name: 'Loud' }).click()
  await expect(html).toHaveAttribute('data-strength', 'loud')
  await expect(page.getByRole('heading', { name: 'Settings' })).toHaveCSS(
    'rotate',
    '-1.5deg',
  )
  await page.getByRole('radio', { name: 'Full' }).click()
  await expect(html).not.toHaveAttribute('data-strength')

  await page.getByRole('radio', { name: 'Ledger' }).click()
  await expect(html).not.toHaveAttribute('data-style')
  await expect(html).toHaveAttribute('data-palette', 'petrol')
  // Strength only applies to Brutal.
  await expect(page.getByRole('radio', { name: 'Loud' })).toBeDisabled()
  await expect(html).toHaveClass(/dark/)
})

test('a Google profile photo shows in the sidebar', async ({ page }) => {
  const photo = 'https://lh3.googleusercontent.com/a/e2e-photo'
  await page.route(photo, (route) =>
    route.fulfill({ path: 'src/app/apple-icon.png' }),
  )
  await seedUserImage(await signUp(page), photo)
  // Drop the cached session, which still has no photo.
  await page.context().clearCookies({ name: /session_data/ })

  await page.reload()
  await expect(page.locator(`img[src="${photo}"]`)).toBeVisible()
})
