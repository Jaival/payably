import { exportAccount } from '@/lib/account'
import { countExport, tooManyDownloads } from '@/lib/daily-limits'
import { today } from '@/lib/dates'
import { requireOrganizationId, requireSession } from '@/lib/session'

// Downloads everything the user and their business have saved, as JSON.
export async function GET() {
  const [{ user }, organizationId] = await Promise.all([
    requireSession(),
    requireOrganizationId(),
  ])
  if (!(await countExport(organizationId))) return tooManyDownloads()
  const data = await exportAccount(user.id, organizationId)
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="payably-export-${today()}.json"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
