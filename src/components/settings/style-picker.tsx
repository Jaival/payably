'use client'

import { saveAppearance } from '@/app/(app)/settings/appearance/actions'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Appearance, Palette, Strength, Style } from '@/lib/appearance'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

const styleOptions: { value: Style; label: string }[] = [
  { value: 'clean', label: 'Ledger' },
  { value: 'split', label: 'Split' },
  { value: 'brutal', label: 'Brutal' },
]

// Swatches match the palettes in globals.css: action, then highlight.
const paletteOptions: { value: Palette; label: string; swatches: string[] }[] =
  [
    { value: 'teal', label: 'Teal', swatches: ['#0b6b6b', '#e3f2f1'] },
    { value: 'petrol', label: 'Petrol', swatches: ['#0f5c6e', '#e2f0f4'] },
    { value: 'ink', label: 'Ink', swatches: ['#1f3f7a', '#e6ecf7'] },
  ]

const strengthOptions: { value: Strength; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'loud', label: 'Loud' },
]

export function StylePicker({ saved }: { saved: Appearance }) {
  // Shows the choice right away; the page restyles once it's saved.
  const [appearance, setAppearance] = useState(saved)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function choose(next: Partial<Appearance>) {
    const previous = appearance
    const updated = { ...appearance, ...next }
    setAppearance(updated)
    startTransition(async () => {
      const { error } = await saveAppearance(updated)
      if (error) {
        setAppearance(previous)
        toast.error(error)
        return
      }
      // The root layout applies the style; render it again.
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6" aria-busy={pending}>
      <Field>
        <FieldLabel id="style-label">Style</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-labelledby="style-label"
          value={appearance.style}
          // Radix sends "" when the active item is clicked again; keep it.
          onValueChange={(value) => value && choose({ style: value as Style })}
        >
          {styleOptions.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className="px-4">
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FieldDescription>
          Ledger pairs a ruled balance strip with rubber-stamp statuses. Split
          uses an open cashflow bar and filled badges. Brutal adds thick
          borders, hard shadows and bold colors.
        </FieldDescription>
      </Field>
      <Field data-disabled={appearance.style === 'brutal'}>
        <FieldLabel id="palette-label">Palette</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-labelledby="palette-label"
          value={appearance.palette}
          disabled={appearance.style === 'brutal'}
          onValueChange={(value) =>
            value && choose({ palette: value as Palette })
          }
        >
          {paletteOptions.map(({ value, label, swatches }) => (
            <ToggleGroupItem key={value} value={value} className="px-4">
              <span className="flex" aria-hidden>
                {swatches.map((color) => (
                  <span
                    key={color}
                    className="size-3 border border-foreground"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FieldDescription>
          Colors for Ledger and Split. Brutal uses Carbon.
        </FieldDescription>
      </Field>
      <Field data-disabled={appearance.style !== 'brutal'}>
        <FieldLabel id="strength-label">Strength</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-labelledby="strength-label"
          value={appearance.strength}
          disabled={appearance.style !== 'brutal'}
          onValueChange={(value) =>
            value && choose({ strength: value as Strength })
          }
        >
          {strengthOptions.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className="px-4">
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FieldDescription>
          Loud adds a dotted background, big tilted titles, tilted badges and
          stickers.
        </FieldDescription>
      </Field>
    </div>
  )
}
