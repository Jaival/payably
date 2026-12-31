import { readFile } from 'node:fs/promises'
import { expect, signUp, test, testPassword } from './fixtures'
import {
  businessOf,
  publicTokenOf,
  seedClient,
  seedGoogleOnly,
  seedInvoice,
  useUpLimit,
} from './seed'

test('download your data, then delete the account and everything in it', async ({
  page,
}) => {
  const email = await signUp(page)
  const organizationId = await businessOf(email)
  const clientId = await seedClient(organizationId, 'Lovelace Ltd')
  const invoiceId = await seedInvoice(organizationId, clientId, 5000)
  const link = `/i/${await publicTokenOf(invoiceId)}`
  expect((await page.request.get(link)).status()).toBe(200)

  await page.goto('/settings/profile')
  const downloading = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download your data' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(
    /^payably-export-\d{4}-\d{2}-\d{2}\.json$/,
  )
  const data = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(data.account.email).toBe(email)
  expect(data.clients).toMatchObject([{ name: 'Lovelace Ltd' }])
  expect(data.invoices).toMatchObject([{ id: invoiceId, total: 5000 }])
  await useUpLimit(`export:${organizationId}`)
  expect((await page.request.get('/settings/profile/export')).status()).toBe(
    429,
  )

  await page.getByRole('button', { name: 'Delete account' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByLabel('Your password').fill('not-my-password')
  await dialog.getByRole('button', { name: 'Delete account' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Invalid password')

  await dialog.getByLabel('Your password').fill(testPassword)
  await dialog.getByRole('button', { name: 'Delete account' }).click()
  await expect(page).toHaveURL('/')

  expect((await page.request.get(link)).status()).toBe(404)
  await page.goto('/dashboard')
  await expect(page).toHaveURL('/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(testPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert').first()).toBeVisible()
  await expect(page).toHaveURL('/sign-in')
})

test('without a password, type your email to delete the account', async ({
  page,
}) => {
  const email = await signUp(page)
  await seedGoogleOnly(email)
  await page.goto('/settings/profile')

  await page.getByRole('button', { name: 'Delete account' }).click()
  const dialog = page.getByRole('alertdialog')
  const confirmation = dialog.getByLabel(`Type ${email} to confirm`)
  await confirmation.fill('someone@example.com')
  await dialog.getByRole('button', { name: 'Delete account' }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()

  await confirmation.fill(email)
  await dialog.getByRole('button', { name: 'Delete account' }).click()
  await expect(page).toHaveURL('/')
  await expect(businessOf(email)).rejects.toThrow('No business')
})
