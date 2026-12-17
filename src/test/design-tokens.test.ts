import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Guards design rules from DESIGN.md so retired fonts and palettes don't
// creep back in. Modeled on src/test/data-access.test.ts.

const retiredFonts =
  /\b(?:Space[\s_-]?Grotesk|JetBrains[\s_-]?Mono)\b|\bInter\b|--font-inter\b/i

const fontFiles = [
  'src/app/layout.tsx',
  'src/app/globals.css',
  'src/components/invoices/invoice-pdf.tsx',
]

const retiredPalettes = /\b(?:emerald|sunshine)\b|#(?:009966|059669|020618)\b/i

const paletteFiles = [
  'src/app/globals.css',
  'src/lib/appearance.ts',
  'src/components/settings/style-picker.tsx',
  'src/components/invoices/invoice-pdf.tsx',
  'src/emails/layout.tsx',
]

it('uses only the unified Plus Jakarta Sans + Instrument Sans + Geist Mono stack', () => {
  const offenders = fontFiles.filter((path) =>
    retiredFonts.test(readFileSync(path, 'utf8')),
  )

  expect(offenders).toEqual([])
})

it('does not reintroduce retired emerald/sunshine palette tokens', () => {
  const offenders = paletteFiles.filter((path) =>
    retiredPalettes.test(readFileSync(path, 'utf8')),
  )

  expect(offenders).toEqual([])
})
