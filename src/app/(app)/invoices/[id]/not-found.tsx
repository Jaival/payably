import { RegisterGap } from '@/components/not-found/register-gap'

// Doesn't say whether the invoice exists in another business.
export default function InvoiceNotFound() {
  return (
    <RegisterGap
      title="We can’t find this invoice."
      lead="It may be a draft that was deleted, or an invoice from another business."
    />
  )
}
