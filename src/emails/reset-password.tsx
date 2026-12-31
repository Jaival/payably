import { ActionEmail } from './layout'

export function ResetPasswordEmail({ url }: { url: string }) {
  return (
    <ActionEmail
      preview="Reset your Payably password"
      heading="Reset your password"
      intro="We received a request to reset your Payably password. The link expires in one hour."
      action={{ label: 'Choose a new password', url }}
      footnote="If you didn't ask for this, you can ignore this email. Your password won't change."
    />
  )
}
