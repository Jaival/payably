import { renderInvoicePdf } from '@/components/invoices/invoice-pdf'
import { NewInvoiceEmail } from '@/emails/new-invoice'
import { emailEnabled, sendEmail } from '@/lib/email/send'
import { formatDate } from '@/lib/dates'
import { publicInvoiceUrl } from '@/lib/invoices/links'
import type { getInvoice } from '@/lib/invoices/queries'
import { log } from '@/lib/logger'
import { getPublicAppearance } from '@/lib/organization'
import { formatMoney } from '@/lib/money'

type SentInvoice = NonNullable<Awaited<ReturnType<typeof getInvoice>>>

// Emails a sent invoice to its client: a link to the public view, with the
// PDF attached. Resolves to the address it went to, if it went: not when
// email is off, the client has no address, delivery failed, or a sending limit
// is reached. The invoice stays sent either way; the business can share the
// link.
export async function emailInvoice(
  invoice: SentInvoice,
  // Where it goes: the address printed on the invoice unless given.
  to: string | null | undefined = invoice.clientDetails?.email,
): Promise<{ emailedTo?: string; limited?: boolean }> {
  const business = invoice.businessDetails
  if (!emailEnabled || !to || !invoice.number || !invoice.publicToken) {
    return {}
  }

  try {
    const businessName = business?.name ?? 'Your supplier'
    const result = await sendEmail({
      to,
      sentAs: { type: 'invoice', organizationId: invoice.organizationId },
      subject: `Invoice ${invoice.number} from ${businessName}`,
      replyTo: business?.email ?? undefined,
      react: (
        <NewInvoiceEmail
          businessName={businessName}
          number={invoice.number}
          amount={formatMoney(invoice.total, invoice.currency)}
          dueDate={formatDate(invoice.dueDate)}
          url={publicInvoiceUrl(invoice.publicToken)}
        />
      ),
      attachments: [
        {
          filename: `${invoice.number}.pdf`,
          // The email itself stays clean; the PDF is the business's.
          content: async () =>
            renderInvoicePdf(
              invoice,
              await getPublicAppearance(invoice.organizationId),
            ),
        },
      ],
    })
    return result === 'sent'
      ? { emailedTo: to }
      : { limited: result === 'rate_limited' }
  } catch (error) {
    log.error('Could not email invoice', { id: invoice.id, error })
    return {}
  }
}
