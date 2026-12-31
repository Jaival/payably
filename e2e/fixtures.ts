import {
  test as base,
  expect,
  type BrowserContext,
  type Page,
} from '@playwright/test'
import { linkFromEmail } from './outbox'

export { expect, linkFromEmail }

// Better Auth rate-limits sign-in, sign-up and password changes per client
// IP (3 per 10 seconds in production builds). Locally every request shares
// one bucket, so give each test its own address. The app reads it from
// x-forwarded-for, the header Vercel sets in production.
// A page that breaks the Content-Security-Policy (next.config.ts) fails its
// test, even when nothing looks wrong, in contexts the test opens too.
// (The fixture callback is named `provide`, not `use`, so the React hooks lint
// rule doesn't mistake it for React's use().)
export const test = base.extend({
  page: async ({ page, browser }, provide) => {
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomAddress() })
    const violations: string[] = []
    const watch = (context: BrowserContext) =>
      context.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) {
          violations.push(message.text())
        }
      })
    watch(page.context())
    browser.on('context', watch)
    await provide(page)
    browser.off('context', watch)
    expect(violations).toEqual([])
  },
})

// A random private IPv4 address, for browser contexts a test opens itself.
export function randomAddress() {
  const octet = () => Math.floor(Math.random() * 254) + 1
  return `10.${octet()}.${octet()}.${octet()}`
}

export const testPassword = 'correct-horse-battery'

// Follows the link that finishes a sign-up, sets the password and signs in.
export async function setPassword(page: Page, email: string, link: string) {
  await page.goto(link)
  await expect(page).toHaveURL(/\/reset-password\?new=&token=/)
  await page.getByLabel('New password').fill(testPassword)
  await page.getByRole('button', { name: 'Set password' }).click()
  await expect(page).toHaveURL('/sign-in?reset=success')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(testPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/dashboard')
}

// Signs up a fresh user through the UI, sets a password from the emailed
// link, and lands on the dashboard.
export async function signUp(page: Page, name = 'Grace Hopper') {
  const email = `e2e-${crypto.randomUUID()}@example.com`
  await page.goto('/sign-up')
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Check your email' }),
  ).toBeVisible()

  await setPassword(page, email, await linkFromEmail(email, /confirm your/i))
  return email
}
