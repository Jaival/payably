import { expect, test } from './fixtures'

const pages = [
  { link: 'Privacy', path: '/privacy', heading: 'Privacy policy' },
  { link: 'Terms', path: '/terms', heading: 'Terms' },
  { link: 'Impressum', path: '/impressum', heading: 'Impressum' },
]

for (const { link, path, heading } of pages) {
  for (const from of ['/', '/sign-up', '/sign-in']) {
    test(`signed out, ${from} links to ${path}`, async ({ page }) => {
      await page.goto(from)
      await page
        .getByRole('navigation', { name: 'Legal' })
        .getByRole('link', { name: link })
        .click()

      await expect(page).toHaveURL(path)
      await expect(
        page.getByRole('heading', { level: 1, name: heading, exact: true }),
      ).toBeVisible()
    })
  }
}

test('sign-up says which terms an account accepts', async ({ page }) => {
  await page.goto('/sign-up')
  const notice = page.getByText('By creating an account')

  await expect(notice.getByRole('link', { name: 'terms' })).toHaveAttribute(
    'href',
    '/terms',
  )
  await expect(
    notice.getByRole('link', { name: 'privacy policy' }),
  ).toHaveAttribute('href', '/privacy')
})
