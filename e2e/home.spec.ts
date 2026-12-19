import { test as base } from '@playwright/test'
import { expect, test } from './fixtures'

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

// Breaks the policy on purpose, so it uses Playwright's own test, which
// doesn't fail on that.
base('responses carry the security headers', async ({ page }) => {
  const response = await page.goto('/')
  const headers = response!.headers()

  expect(headers['content-security-policy']).toContain("default-src 'self'")
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['strict-transport-security']).toBe('max-age=63072000')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(headers['permissions-policy']).toContain('camera=()')

  // The policy works: a script from
  // another site never loads.
  const violation = page.waitForEvent('console', (message) =>
    message.text().includes('Content Security Policy'),
  )
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.src = 'https://example.com/script.js'
    document.head.append(script)
  })
  await violation
})
