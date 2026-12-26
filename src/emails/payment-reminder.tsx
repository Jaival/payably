import { ActionEmail } from './layout'

type PaymentReminderEmailProps = {
  businessName: string
  number: string
  // Formatted, e.g. "€500.00" and "Oct 15, 2026". The balance is what's left
  // to pay; amountPaid is set once part of the invoice is paid.
  balance: string
  amountPaid?: string
  dueDate: string
  overdue: boolean
  // Whether a reply reaches the business.
  canReply: boolean
  url: string
}

// Sent to the client on the days the business picked, until the invoice is
// paid. Only facts about this invoice: anything promotional could make it
// advertising, which needs the client's consent.
export function PaymentReminderEmail({
  businessName,
  number,
  balance,
  amountPaid,
  dueDate,
  overdue,
  canReply,
  url,
}: PaymentReminderEmailProps) {
  const paid = amountPaid ? ` ${amountPaid} has already been paid.` : ''
  const reply = canReply
    ? ` Already paid, or have a question? Reply to this email to reach ${businessName}.`
    : ''
  return (
    <ActionEmail
      preview={`${balance} ${overdue ? 'was' : 'is'} due on ${dueDate}`}
      heading={
        overdue
          ? `Invoice ${number} is overdue`
          : `Invoice ${number} is due ${dueDate}`
      }
      intro={
        overdue
          ? `This is a friendly reminder that invoice ${number} from ${businessName} was due on ${dueDate}. ${balance} is left to pay.${paid}`
          : `This is a friendly reminder that invoice ${number} from ${businessName} is due on ${dueDate}. ${balance} is left to pay.${paid}`
      }
      action={{ label: 'View invoice', url }}
      footnote={`${businessName} sent you this reminder with Payably.${reply}`}
    />
  )
}
