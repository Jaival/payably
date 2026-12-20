import { env } from '@/env/server'

// Who runs Payably, as printed on the Impressum, the privacy policy and the
// terms. German law wants the full postal address: street, number, postcode
// and city.
export const operator = {
  name: 'Jaival Saija',
  address: env.OPERATOR_ADDRESS,
  country: 'Germany',
  email: 'saijajaival@gmail.com',
}

// Change it with the text of any of these pages.
export const legalUpdated = 'December 20, 2026'
