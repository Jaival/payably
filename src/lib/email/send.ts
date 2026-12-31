import { env } from '@/env/server'
import { countEmail, type SentAs } from '@/lib/email/counts'
import { log } from '@/lib/logger'
import { render } from '@react-email/components'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Resend } from 'resend'

// Email that depends on delivery (verification, password reset) is only
// turned on when something can actually deliver it.
export const emailEnabled = !!(env.RESEND_API_KEY || env.EMAIL_OUTBOX_DIR)

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null

type Email = {
  to: string
  // Decides which sending limits it counts towards.
  sentAs: SentAs
  subject: string
  react: React.ReactElement
  // Where replies go instead of EMAIL_FROM, e.g. the business that billed.
  replyTo?: string
  // Made only once the email may be sent.
  attachments?: { filename: string; content: () => Promise<Buffer> }[]
  // Resend accepts one email per key for 24 hours, so sending again with
  // the same key and content never delivers a second copy.
  idempotencyKey?: string
}

// How handing over an email went:
//   sent          accepted for delivery (or written to the outbox)
//   refused       not accepted, so nothing went out
//   rate_limited  refused because a sending limit is reached
//   unknown       no clear answer, so it may have gone out
export type SendResult = 'sent' | 'refused' | 'rate_limited' | 'unknown'

// Resolves to how it went. Failures are logged, never thrown.
export async function sendEmail({
  to,
  sentAs,
  subject,
  react,
  replyTo,
  attachments: attached = [],
  idempotencyKey,
}: Email): Promise<SendResult> {
  if (!(await countEmail(to, sentAs))) {
    log.warn('Email not sent: limit reached', { type: sentAs.type })
    return 'rate_limited'
  }

  const [html, text, attachments] = await Promise.all([
    render(react),
    render(react, { plainText: true }),
    Promise.all(
      attached.map(async ({ filename, content }) => ({
        filename,
        content: await content(),
      })),
    ),
  ])

  if (env.EMAIL_OUTBOX_DIR) {
    // Tests read these files instead of a real inbox.
    await mkdir(env.EMAIL_OUTBOX_DIR, { recursive: true })
    const file = `${Date.now()}-${crypto.randomUUID()}.json`
    await writeFile(
      path.join(env.EMAIL_OUTBOX_DIR, file),
      JSON.stringify({
        to,
        subject,
        replyTo,
        html,
        text,
        attachments: attachments.map(({ filename, content }) => ({
          filename,
          size: content.length,
        })),
      }),
    )
    return 'sent'
  }

  if (!resend) {
    log.warn('Email not sent: no RESEND_API_KEY', { subject })
    return 'refused'
  }

  const { error } = await resend.emails.send(
    { from: env.EMAIL_FROM, to, subject, html, text, replyTo, attachments },
    { idempotencyKey },
  )
  // The key was used with other content, so an earlier try was accepted:
  // Resend doesn't keep the keys of emails it refused.
  if (!error || error.name === 'invalid_idempotent_request') return 'sent'

  // A key says which email it is without naming anyone, as subjects do.
  log.error('Could not send email', {
    ...(idempotencyKey ? { idempotencyKey } : { subject }),
    error,
  })
  if (
    // No HTTP answer.
    error.statusCode === null ||
    // An earlier try with this key is still being handled.
    error.name === 'concurrent_idempotent_requests'
  ) {
    return 'unknown'
  }
  return error.statusCode === 429 ? 'rate_limited' : 'refused'
}
