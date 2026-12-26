import { env } from '@/env/server'
import { sendDueReminders } from '@/lib/invoices/reminder-job'

export const maxDuration = 300

// Runs the daily payment reminders. Vercel calls it with CRON_SECRET, which
// is all that protects it: without the secret it's closed to everyone.
export async function GET(request: Request) {
  if (
    !env.CRON_SECRET ||
    request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`
  ) {
    return new Response('Unauthorized', { status: 401 })
  }
  const summary = await sendDueReminders()
  return Response.json(summary ?? { skipped: 'email is off' })
}
