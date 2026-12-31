import { ActionEmail } from './layout'

export function VerifyEmail({ name, url }: { name: string; url: string }) {
  return (
    <ActionEmail
      preview="Confirm your email to start using Payably"
      heading="Confirm your email"
      intro={`Hi ${name}, set a password to confirm your email address and finish setting up your Payably account. The link expires in one hour.`}
      action={{ label: 'Set your password', url }}
      footnote="If you didn't create an Payably account, you can ignore this email."
    />
  )
}
