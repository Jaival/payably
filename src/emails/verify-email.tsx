import { ActionEmail } from './layout'

// Goes to an address nobody has confirmed yet, so it repeats nothing that was
// typed at sign-up, such as the name.
export function VerifyEmail({ url }: { url: string }) {
  return (
    <ActionEmail
      preview="Confirm your email to start using Payably"
      heading="Confirm your email"
      intro="Set a password to confirm your email address and finish setting up your Payably account. The link expires in one hour."
      action={{ label: 'Set your password', url }}
      footnote="If you didn't create a Payably account, you can ignore this email."
    />
  )
}
