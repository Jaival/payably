import { countUse } from '@/lib/daily-counts'

// What costs storage or computing time, with room to spare for normal use.
// Each counts one use, and returns false once the UTC day's limit is reached.

// Replaced logos are kept, for the invoices already sent with them.
export const countLogoUpload = (organizationId: string) =>
  countUse([{ key: `logo:${organizationId}`, max: 20 }])

export const countExport = (organizationId: string) =>
  countUse([{ key: `export:${organizationId}`, max: 20 }])

export const countPdf = (organizationId: string) =>
  countUse([{ key: `pdf:${organizationId}`, max: 300 }])

// Per invoice, so nobody with one link can stop a business's other clients.
export const countPublicPdf = (invoiceId: string) =>
  countUse([{ key: `public-pdf:${invoiceId}`, max: 50 }])

export const tooManyDownloads = () =>
  new Response('Too many downloads today. Try again tomorrow.', { status: 429 })
