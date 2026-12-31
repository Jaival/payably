'use server'

import { env } from '@/env/server'
import { businessProfileSchema, LOGO_MAX_BYTES } from '@/lib/business-profile'
import { countLogoUpload } from '@/lib/daily-limits'
import { emailEnabled } from '@/lib/email/send'
import { cleanLogo } from '@/lib/logo'
import { getMemberRole, upsertBusinessProfile } from '@/lib/organization'
import { requireOrganizationId, requireSession } from '@/lib/session'
import { put } from '@vercel/blob'
import { refresh } from 'next/cache'
import * as z from 'zod'

export type BusinessProfileState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  fieldErrors?: Partial<Record<string, string[]>>
}

const fields = Object.keys(businessProfileSchema.shape)

export async function saveBusinessProfile(
  _previous: BusinessProfileState,
  formData: FormData,
): Promise<BusinessProfileState> {
  const [{ user }, organizationId] = await Promise.all([
    requireSession(),
    requireOrganizationId(),
  ])
  const role = await getMemberRole(user.id, organizationId)
  if (role !== 'owner' && role !== 'admin') {
    return {
      status: 'error',
      message: 'Only an owner or admin can change the business profile.',
    }
  }

  const parsed = businessProfileSchema.safeParse({
    ...Object.fromEntries(
      fields.map((field) => [field, String(formData.get(field) ?? '')]),
    ),
    // The form only offers these while email is on.
    reminderDays: emailEnabled ? formData.getAll('reminderDays') : undefined,
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Check the highlighted fields.',
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    }
  }

  // undefined: keep the current logo. null: remove it.
  let logoUrl: string | null | undefined
  const logo = formData.get('logo')
  if (logo instanceof File && logo.size > 0) {
    const uploaded = await uploadLogo(organizationId, logo)
    if ('error' in uploaded) {
      return {
        status: 'error',
        message: uploaded.error,
        fieldErrors: { logo: [uploaded.error] },
      }
    }
    logoUrl = uploaded.url
  } else if (formData.get('removeLogo') === 'true') {
    logoUrl = null
  }

  // A replaced or removed logo's file is kept: invoices already sent copied
  // its URL, and their PDFs still load it.
  await upsertBusinessProfile(organizationId, {
    ...parsed.data,
    ...(logoUrl !== undefined && { logoUrl }),
  })

  refresh()
  return { status: 'success' }
}

async function uploadLogo(
  organizationId: string,
  file: File,
): Promise<{ url: string } | { error: string }> {
  if (!env.BLOB_READ_WRITE_TOKEN) {
    return { error: 'Logo upload is not set up on this server.' }
  }
  if (file.size > LOGO_MAX_BYTES) {
    return { error: 'Logos must be 512 KB or smaller.' }
  }
  if (!(await countLogoUpload(organizationId))) {
    return { error: 'That’s a lot of logos for one day. Try again tomorrow.' }
  }
  const logo = await cleanLogo(new Uint8Array(await file.arrayBuffer()))
  if (!logo) {
    return { error: 'Upload a PNG or JPEG of up to 16 megapixels.' }
  }

  const blob = await put(
    `logos/${organizationId}/logo.${logo.extension}`,
    logo.data,
    {
      access: 'public',
      addRandomSuffix: true,
      contentType: logo.contentType,
    },
  )
  return { url: blob.url }
}
