import { InvoicePdf } from '@/components/invoices/invoice-pdf'
import { renderToBuffer } from '@react-pdf/renderer'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

const party = {
  name: 'Acme',
  email: 'billing@acme.test',
  taxId: null,
  addressLine1: 'Main St 1',
  addressLine2: null,
  city: 'Berlin',
  region: null,
  postalCode: '10115',
  country: 'DE',
}

const invoice = {
  id: '00000000-0000-4000-8000-000000000001',
  number: 'INV-0001',
  status: 'sent',
  currency: 'EUR',
  issueDate: '2026-10-01',
  dueDate: '2026-10-15',
  paidOn: null,
  notes: 'Thanks!',
  terms: null,
  businessDetails: { ...party, logoUrl: null },
  clientDetails: { ...party, name: 'Globex' },
  lines: [
    {
      id: '00000000-0000-4000-8000-000000000002',
      description: 'Design work',
      quantity: 2000,
      unitPrice: 5000,
      taxRate: 1900,
      discountRate: 0,
    },
  ],
} as unknown as Parameters<typeof InvoicePdf>[0]['invoice']

describe('InvoicePdf', () => {
  it('renders a PDF document', async () => {
    const pdf = await renderToBuffer(InvoicePdf({ invoice }))
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  })

  it('embeds its fonts, so every viewer shows the same characters', async () => {
    const pdf = await renderToBuffer(InvoicePdf({ invoice }))
    const text = pdf.toString('latin1')
    expect(text).toContain('Arimo-Regular')
    expect(text).toContain('Arimo-Bold')
    expect(text).not.toContain('Helvetica')
  })

  it('embeds the logo', async () => {
    const data = await sharp({
      create: { width: 40, height: 20, channels: 3, background: '#0b6b6b' },
    })
      .png()
      .toBuffer()
    const pdf = await renderToBuffer(
      InvoicePdf({ invoice, logo: { data, format: 'png' } }),
    )
    expect(pdf.toString('latin1')).toContain('/Subtype /Image')
  })

  it('embeds the Brutal fonts in the Brutal style', async () => {
    const pdf = await renderToBuffer(
      InvoicePdf({
        invoice,
        appearance: { style: 'brutal', palette: 'petrol', strength: 'loud' },
      }),
    )
    const text = pdf.toString('latin1')
    expect(text).toContain('PlusJakartaSans')
    expect(text).toContain('GeistMono')
  })
})
