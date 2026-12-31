import { detectLogoType } from '@/lib/business-profile'
import { log } from '@/lib/logger'
import sharp from 'sharp'

// A small file can hold a huge image, and the PDF renderer decodes all of it.
const MAX_PIXELS = 16_000_000

// Reads a PNG or JPEG and writes it again, at most twice the size a printed
// invoice needs and without its metadata (photos carry their location).
// Returns undefined if it is another kind of file, damaged or too large.
export async function cleanLogo(bytes: Uint8Array) {
  const type = detectLogoType(bytes)
  if (!type) return undefined
  const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
    .autoOrient()
    .resize({
      width: 1000,
      height: 400,
      fit: 'inside',
      withoutEnlargement: true,
    })
  try {
    const data = await (
      type.extension === 'png' ? image.png() : image.jpeg({ quality: 90 })
    ).toBuffer()
    return { ...type, data }
  } catch {
    return undefined
  }
}

// A stored logo for a PDF. Cleaned again, because logos uploaded before
// cleanLogo was used are stored as they came. Without it, the PDF prints the
// business name instead.
export async function loadLogo(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!response.ok) throw new Error(`Logo answered ${response.status}`)
    const logo = await cleanLogo(new Uint8Array(await response.arrayBuffer()))
    if (!logo) throw new Error('Logo is damaged or too large')
    return { data: logo.data, format: logo.extension }
  } catch (error) {
    log.error('Invoice PDF made without its logo', { error })
    return undefined
  }
}
