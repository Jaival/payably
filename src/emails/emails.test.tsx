import { render } from '@react-email/components'
import { describe, expect, it } from 'vitest'

import { NewInvoiceEmail } from './new-invoice'
import { PaymentReminderEmail } from './payment-reminder'
import { ResetPasswordEmail } from './reset-password'
import { VerifyEmail } from './verify-email'

const url = 'https://payably.example/api/auth/verify-email?token=abc&x=1'

describe('account emails', () => {
  it('verification email greets the user and carries the link', async () => {
    const text = await render(VerifyEmail({ name: 'Ada', url }), {
      plainText: true,
    })
    expect(text).toContain('Hi Ada')
    expect(text).toContain(url)
  })

  it('reset email puts the link on the button', async () => {
    const html = await render(ResetPasswordEmail({ name: 'Ada', url }))
    expect(html).toContain(`href="${url.replace('&', '&amp;')}"`)
    expect(html).toContain('Choose a new password')
  })
})

describe('invoice emails', () => {
  it('names the business, amount and due date, and links the invoice', async () => {
    const link = 'https://payably.example/i/abc'
    const text = await render(
      NewInvoiceEmail({
        businessName: 'Acme',
        number: 'INV-0001',
        amount: '€1,190.00',
        dueDate: 'Oct 15, 2026',
        url: link,
      }),
      { plainText: true },
    )
    expect(text).toContain('NEW INVOICE FROM ACME')
    expect(text).toContain(
      'Invoice INV-0001 for €1,190.00 is due on Oct 15, 2026',
    )
    expect(text).toContain(link)
  })
})

describe('payment reminder', () => {
  const reminder = (
    props: Partial<Parameters<typeof PaymentReminderEmail>[0]>,
  ) =>
    render(
      PaymentReminderEmail({
        businessName: 'Acme',
        number: 'INV-0001',
        balance: '€500.00',
        dueDate: 'Jan 15, 2027',
        overdue: false,
        canReply: true,
        url: 'https://payably.example/i/abc',
        ...props,
      }),
      // Unwrapped, so sentences can be matched whole.
      { plainText: true, htmlToTextOptions: { wordwrap: false } },
    )

  it('says when the invoice is due and what is left to pay', async () => {
    const text = await reminder({})
    expect(text).toContain(
      'invoice INV-0001 from Acme is due on Jan 15, 2027. €500.00 is left to pay.',
    )
    expect(text).not.toContain('already been paid')
    expect(text).toContain('https://payably.example/i/abc')
    expect(text).toContain(
      'Acme sent you this reminder with Payably. Already paid, or have a question? Reply to this email to reach Acme.',
    )
  })

  it('says when it is overdue and partly paid', async () => {
    const text = await reminder({ overdue: true, amountPaid: '€690.00' })
    expect(text).toContain('INVOICE INV-0001 IS OVERDUE')
    expect(text).toContain(
      'was due on Jan 15, 2027. €500.00 is left to pay. €690.00 has already been paid.',
    )
  })

  it('asks for no reply when the business has no address', async () => {
    const text = await reminder({ canReply: false })
    expect(text).toContain('Acme sent you this reminder with Payably.')
    expect(text).not.toContain('Reply')
  })
})
