import {
  expect,
  linkFromEmail,
  setPassword,
  signUp,
  test,
  testPassword,
} from './fixtures'
import { endEmailWait } from './seed'

test('signed-out visitors are sent from the dashboard to sign-in', async ({
  page,
}) => {
  await page.goto('/dashboard')

  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('sign up, set a password from the email, sign out, and sign back in', async ({
  page,
}) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`

  await page.goto('/sign-up')
  await page.getByLabel('Name').fill('Ada Lovelace')
  await page.getByLabel('Email').fill(email)
  await expect(page.getByLabel('Password')).toHaveCount(0)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Check your email' }),
  ).toBeVisible()

  await setPassword(page, email, await linkFromEmail(email, /confirm your/i))
  await expect(
    page.getByRole('heading', { name: 'Welcome, Ada Lovelace' }),
  ).toBeVisible()
  // The personal organization is created and active on the first session.
  await expect(
    page.locator('[data-sidebar="header"]').getByText('Ada Lovelace'),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Password').fill(testPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/dashboard')
})

test('asks for another link before confirming', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`
  await page.clock.install()
  await page.goto('/sign-up')
  await page.getByLabel('Name').fill('Grace Hopper')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Check your email' }),
  ).toBeVisible()
  const resend = page.getByRole('button', { name: 'Resend email' })
  await expect(resend).toBeDisabled()
  await linkFromEmail(email, /confirm your/i)
  await endEmailWait()
  await page.clock.runFor('01:10')
  await resend.click()
  await expect(page.getByText('Sent another link')).toBeVisible()

  // The second email's link works.
  await setPassword(page, email, await linkFromEmail(email, /confirm your/i, 2))
})

test('signing up again before confirming sends another link', async ({
  page,
}) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`
  for (const count of [1, 2]) {
    await page.goto('/sign-up')
    await page.getByLabel('Name').fill('Grace Hopper')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(
      page.getByRole('heading', { name: 'Check your email' }),
    ).toBeVisible()
    await linkFromEmail(email, /confirm your/i, count)
    await endEmailWait()
  }
  await setPassword(page, email, await linkFromEmail(email, /confirm your/i, 2))
})

test('reset a forgotten password by email', async ({ page }) => {
  const email = await signUp(page)
  await endEmailWait()
  const newPassword = 'battery-staple-horse'
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')

  await page.getByRole('link', { name: 'Forgot password?' }).click()
  // Wait for the page, or the sign-in form's Email field gets filled.
  await expect(
    page.getByRole('heading', { name: 'Reset your password' }),
  ).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(
    page.getByRole('heading', { name: 'Check your email' }),
  ).toBeVisible()

  await page.goto(await linkFromEmail(email, /reset your/i))
  await expect(page).toHaveURL(/\/reset-password\?token=/)
  await page.getByLabel('New password').fill(newPassword)
  await page.getByRole('button', { name: 'Reset password' }).click()

  await expect(page).toHaveURL('/sign-in?reset=success')
  await expect(page.getByText('Password updated')).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(newPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/dashboard')
})

test('an invalid reset link offers a new one', async ({ page }) => {
  await page.goto('/reset-password?error=INVALID_TOKEN')
  await expect(
    page.getByRole('heading', { name: 'This link has expired' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Request a new link' }).click()
  await expect(page).toHaveURL('/forgot-password')
})

test.describe('before the page’s JavaScript runs', () => {
  test.use({ javaScriptEnabled: false })

  test('a submitted form keeps what was typed out of the address', async ({
    page,
  }) => {
    await page.goto('/sign-in')
    await page.getByLabel('Email').fill('ada@example.com')
    await page.getByLabel('Password').fill(testPassword)
    const [request] = await Promise.all([
      page.waitForRequest((sent) => sent.isNavigationRequest()),
      page.getByRole('button', { name: 'Sign in', exact: true }).click(),
    ])
    expect(request.method()).toBe('POST')
    await expect(page).toHaveURL('/sign-in')
    await expect(page.getByLabel('Password')).toBeVisible()
  })
})
