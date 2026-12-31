import { cleanLogo, loadLogo } from '@/lib/logo'
import sharp from 'sharp'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('@/lib/logger', () => ({ log: { error: vi.fn() } }))
afterEach(() => vi.unstubAllGlobals())

const image = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 4, background: '#0b6b6b80' },
  })

it('makes a large logo smaller, keeping its shape and transparency', async () => {
  const logo = await cleanLogo(await image(3000, 600).png().toBuffer())
  expect(logo).toMatchObject({ contentType: 'image/png', extension: 'png' })
  expect(await sharp(logo!.data).metadata()).toMatchObject({
    format: 'png',
    width: 1000,
    height: 200,
    hasAlpha: true,
  })
})

it('turns a photo the right way up and drops its metadata', async () => {
  const photo = await image(200, 100)
    .jpeg()
    .withExif({ IFD0: { Copyright: 'Ada' } })
    .withMetadata({ orientation: 6 })
    .toBuffer()
  const logo = await cleanLogo(photo)
  const metadata = await sharp(logo!.data).metadata()
  expect(metadata).toMatchObject({ format: 'jpeg', width: 100, height: 200 })
  expect(metadata.exif).toBeUndefined()
})

it('refuses an image with too many pixels, however small the file', async () => {
  const huge = await image(4001, 4000).png().toBuffer()
  expect(huge.length).toBeLessThan(512 * 1024)
  expect(await cleanLogo(huge)).toBeUndefined()
})

it('refuses damaged files and other formats', async () => {
  const png = await image(100, 50).png().toBuffer()
  // The length of the chunk after the 8-byte signature and the header.
  const badLength = Buffer.from(png)
  badLength.writeUInt32BE(0x7fffffff, 33)
  expect(await cleanLogo(badLength)).toBeUndefined()
  expect(await cleanLogo(png.subarray(0, 40))).toBeUndefined()
  expect(
    await cleanLogo(new TextEncoder().encode('<svg xmlns=')),
  ).toBeUndefined()
})

it('loads a stored logo, and goes without one it cannot use', async () => {
  const answer = async (response: Response) => {
    vi.stubGlobal('fetch', async () => response)
    return loadLogo('https://store.example/logo.png')
  }
  const body = async (width: number, height: number) =>
    new Response(new Uint8Array(await image(width, height).png().toBuffer()))
  expect(await answer(await body(100, 50))).toMatchObject({ format: 'png' })
  expect(await answer(await body(4001, 4000))).toBeUndefined()
  expect(await answer(new Response(null, { status: 404 }))).toBeUndefined()
})
