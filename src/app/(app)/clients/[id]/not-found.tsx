import { RegisterGap } from '@/components/not-found/register-gap'

// Doesn't say whether the client exists in another business.
export default function ClientNotFound() {
  return (
    <RegisterGap
      title="We can’t find this client."
      lead="It may have been deleted, or belong to another business."
    />
  )
}
