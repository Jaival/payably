# Plan 005: New colors — a "Ledger" Clean theme with three palettes, and one "Carbon" Brutal palette

> **Revised 2026-11-16**: the owner replaced Ledger's single deep green with
> three palettes to pick from — Teal (the default), Petrol and Ink. The
> palette now belongs to Clean, not Brutal, so this plan changes the palette
> model too. `main` has moved since the plan was first written
> (`feat/dashboard` merged); expect the drift check to list changes and
> compare the excerpts.

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- src/app/globals.css src/app/layout.tsx src/components/settings/style-picker.tsx src/components/invoices/invoice-pdf.tsx src/emails/layout.tsx e2e/settings.spec.ts e2e/invoices.spec.ts src/lib/appearance.ts src/lib/appearance.test.ts src/db/schema/auth.ts src/components/invoices/invoice-pdf.test.tsx src/test/tenant-isolation.db.test.ts drizzle`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (visual change across the whole app; no visual tests exist)
- **Depends on**: plans/001-seed-demo-data.md (needed to look at the result with data)
- **Category**: direction
- **Planned at**: commit `0c0c28f`, 2026-11-11; revised 2026-11-16 (three
  Clean palettes)

## Why this matters

The app has two looks. "Clean" is the stock shadcn/ui Neutral + Slate theme
with an emerald button: it looks like every other shadcn app, and its light
primary button has about 3.5:1 text contrast (WCAG AA needs 4.5:1). "Brutal"
is well built but uses the standard neo-brutalist colors, and its "Sunshine"
palette highlights the current page in a pink that is almost the same as the
"overdue" status pink (#ff7ab6 next to #ff5c8a), so "you are here" and "this
is late" look alike. The owner chose new colors: a warm-paper
"Ledger" look for Clean with three palettes to pick from (Teal, the default;
Petrol; Ink), and one Brutal palette, "Carbon", whose action and highlight
colors never match a status color. Every text pair below was checked at
4.5:1 or better.

## Current state

- `src/app/globals.css` — all theme tokens. Four token blocks matter:
  1. `:root, [data-style='clean'] { … }` (Clean light), starts at line 55.
  2. `.dark, .dark [data-style='clean'] { … }` inside `@media screen` (Clean
     dark), starts at line 95.
  3. `[data-style='brutal'] { … }` (Brutal light), starts at line 137,
     followed by `[data-style='brutal'][data-palette='sunshine'] { … }` at
     line 183.
  4. `.dark[data-style='brutal'], .dark [data-style='brutal'] { … }` (Brutal
     dark) at line 198, followed by the dark Sunshine block at line 224.

  Excerpts to confirm you are in the right place:

```css
/* src/app/globals.css:50-65 */
/*
 * Payably theme, built on shadcn/ui tokens.
 * Light: Neutral base. Dark: Slate base. Primary: Emerald in both. Radius 0.
 * Also the Clean style on an element inside Brutal.
 */
:root,
[data-style='clean'] {
  --radius: 0rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.596 0.145 163.225);
  --primary-foreground: oklch(0.979 0.021 166.113);
```

```css
/* src/app/globals.css:183-191 */
[data-style='brutal'][data-palette='sunshine'] {
  --background: #fff6dc;
  --primary: #ffd23f;
  --muted: #f7e8bd;
  --muted-foreground: #4a4a4a;
  --accent: #ff7ab6;
  --status-sent: #6ea8ff;
  --dot: #f0d98f;
}
```

- `src/lib/appearance.ts` — the saved appearance: `style` (`clean` |
  `brutal`), `palette` (`emerald` | `sunshine`), `strength` (`full` | `loud`).
  The palette is stored on the user row (`ui_palette` column, plain `text`
  with default `'emerald'`; the enum is TypeScript-only) and emitted as a
  `data-palette` attribute, today for Brutal only. **This plan moves the
  palette to Clean**: the values become `teal` | `petrol` | `ink`, Clean
  emits `data-palette`, and Brutal stops emitting it. `userAppearance`
  already falls back to the default for a stored value that is no longer
  offered, so old `emerald` and `sunshine` rows read as `teal`.
- `src/db/schema/auth.ts:25` —
  `uiPalette: text('ui_palette', { enum: ['emerald', 'sunshine'] }).default('emerald')`.
- `src/lib/auth.ts:49-54` — the Better Auth `additionalFields.uiPalette`,
  built from `palettes` and `defaultAppearance.palette`. It follows
  `appearance.ts`; no edit needed.
- `src/app/layout.tsx:72` spreads `appearanceAttributes(appearance)` on
  `<html>`; `src/app/i/[token]/page.tsx:60` spreads
  `appearanceScope(appearance)` on the public invoice.
- `src/components/settings/style-picker.tsx` — the Appearance settings UI.
  It has three fields: Style, Palette, Strength. The Palette field is lines
  16–21 (`paletteOptions`) and 72–100 (the `<Field>` with
  `id="palette-label"`).
- `src/components/invoices/invoice-pdf.tsx` — the PDF can't read CSS, so it
  repeats the colors:

```tsx
// src/components/invoices/invoice-pdf.tsx:50-51
// The brand's emerald and neutral greys; PDFs can't read the CSS theme.
const colors = { accent: '#059669', muted: '#737373', border: '#e5e5e5' }
```

```tsx
// src/components/invoices/invoice-pdf.tsx:101-108
const ink = '#0a0a0a'
const brutalColors: Record<
  Palette,
  { action: string; highlight: string; tint: string }
> = {
  emerald: { action: '#10b981', highlight: '#6ee7b7', tint: '#f3ecd8' },
  sunshine: { action: '#ffd23f', highlight: '#ff7ab6', tint: '#f7e8bd' },
}
```

- `src/app/layout.tsx:47-52` — browser theme colors: `'#ffffff'` (light) and
  `'#020618'` (dark).
- `src/emails/layout.tsx:26` — `const primary = '#009966'`, the email
  button's background, with white text (about 3.5:1).
- `e2e/settings.spec.ts:69-112` — the test
  `'pick the Brutal style, saved on the account'` clicks the "Sunshine"
  radio and asserts `data-palette="sunshine"` and the Sunshine dark
  background `rgb(22, 19, 11)`.
- Conventions:
  - Brutal's ink stays `#0a0a0a`. Brutal fills are bright with dark text;
    Brutal never puts white text on a palette color.
  - Status colors (`--status-overdue`, `--status-sent`, `--status-paid`,
    `--status-draft`) only exist in Brutal; Clean shows statuses with badge
    variants.
  - Hex values are fine in this file (the Brutal blocks already use them).
  - Code style elsewhere: no semicolons, single quotes, 2 spaces.

## Commands you will need

- Format check: `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass
- Build: `bun run build` → exit 0 (needs `DATABASE_URL` and
  `BETTER_AUTH_SECRET`; proves the CSS compiles)
- One E2E file: `bunx playwright test e2e/settings.spec.ts` → all pass (needs
  `.env.local`, and `bunx playwright install chromium` once)

## Scope

**In scope** (the only files you should modify):

- `src/app/globals.css`
- `src/app/layout.tsx` (the two `themeColor` values only)
- `src/components/settings/style-picker.tsx`
- `src/components/invoices/invoice-pdf.tsx` (the color constants only)
- `src/emails/layout.tsx` (the `primary` constant only)
- `src/lib/appearance.ts`, `src/lib/appearance.test.ts`
- `src/db/schema/auth.ts` (the `uiPalette` line only) and the one migration
  `bun run db:generate` writes under `drizzle/`
- `src/components/invoices/invoice-pdf.test.tsx`,
  `src/test/tenant-isolation.db.test.ts` (the palette names only)
- `e2e/settings.spec.ts` (one test)
- `e2e/invoices.spec.ts` (one assertion)

**Out of scope** (do NOT touch):

- `src/lib/auth.ts`, `src/lib/organization.ts`,
  `src/app/(app)/settings/appearance/actions.ts` — they read the palette
  through `appearance.ts` and need no change.
- Existing rows: do not write an `UPDATE` for stored `emerald` / `sunshine`
  values. They fall back to Teal when read.
- `src/components/logo.tsx`, `src/app/opengraph-image.tsx`, `public/**`,
  `scripts/generate-icons.ts` — the logo, favicon and share image keep their
  colors for now (they must change together; deferred).
- Component files under `src/components/ui/**` — this plan changes tokens,
  not components. No new borders, shadows, fonts or layouts.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `feat/new-colors` from `main`.
- Conventional commits, checked by commitlint. Suggested, one per step
  group: `feat(ui): Ledger colors for the Clean style`,
  `feat(ui): one Carbon palette for the Brutal style`,
  `feat(settings): Teal, Petrol and Ink palettes for Clean`.
- Never run `git stash -u` in this repo.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Clean light → "Ledger"

In `src/app/globals.css`, in the `:root, [data-style='clean']` block, set
these tokens to these values. Leave `--radius`, the `--chart-2` to
`--chart-5` values, `--heading`, `--figures` and `--destructive-foreground`
as they are.

```css
--background: #fbfaf7;
--foreground: #1a1a17;
--card: #ffffff;
--card-foreground: #1a1a17;
--popover: #ffffff;
--popover-foreground: #1a1a17;
--primary: #0b6b6b;
--primary-foreground: #ffffff;
--secondary: #f1efe9;
--secondary-foreground: #1a1a17;
--muted: #f1efe9;
--muted-foreground: #66635b;
--accent: #e3f2f1;
--accent-foreground: #0a3b3b;
--destructive: #b42318;
--border: #e2dfd6;
--input: #cfcabd;
--ring: #0b6b6b;
--chart-1: #0b6b6b;
--sidebar: #f6f4ee;
--sidebar-foreground: #1a1a17;
--sidebar-primary: #0b6b6b;
--sidebar-primary-foreground: #ffffff;
--sidebar-accent: #e3f2f1;
--sidebar-accent-foreground: #0a3b3b;
--sidebar-border: #e2dfd6;
--sidebar-ring: #0b6b6b;
```

Replace the comment above the block (lines 50–54) with:

```css
/*
 * Payably theme, built on shadcn/ui tokens. Clean is "Ledger": warm paper,
 * near-black ink and one action color, in light and dark. Radius 0. The
 * values here are the default palette, Teal; Petrol and Ink are further
 * down. Also the Clean style on an element inside Brutal. Every text pair
 * is at least 4.5:1.
 */
```

**Verify**: `grep -c "oklch" src/app/globals.css` is lower than before, and
`grep -n "0b6b6b" src/app/globals.css` shows the lines above.

### Step 2: Clean dark

In the `.dark, .dark [data-style='clean']` block, set:

```css
--background: #111311;
--foreground: #ecebe4;
--card: #191c19;
--card-foreground: #ecebe4;
--popover: #191c19;
--popover-foreground: #ecebe4;
--primary: #3dd6c6;
--primary-foreground: #052826;
--secondary: #232723;
--secondary-foreground: #ecebe4;
--muted: #232723;
--muted-foreground: #a3a69c;
--accent: #1b3231;
--accent-foreground: #d2f4f0;
--destructive: #f97066;
--ring: #3dd6c6;
--chart-1: #3dd6c6;
--sidebar: #191c19;
--sidebar-foreground: #ecebe4;
--sidebar-primary: #3dd6c6;
--sidebar-primary-foreground: #052826;
--sidebar-accent: #1b3231;
--sidebar-accent-foreground: #d2f4f0;
--sidebar-ring: #3dd6c6;
```

Leave `--border`, `--input`, `--sidebar-border` (the translucent white
values) and `--chart-2` to `--chart-5` as they are.

**Verify**: `grep -n "3dd6c6" src/app/globals.css` shows the lines above.

### Step 2b: The Petrol and Ink palettes

Teal needs no block of its own: it is the value in the two Clean blocks.
Add the following after the Clean dark `@media screen { … }` block and
before the Brutal comment. The order matters: these blocks must come after
both Clean blocks, because they have the same specificity and win by being
later.

```css
/*
 * Clean's other palettes, picked with data-palette. Teal is the default,
 * set above. Only the action and highlight colors change.
 */
[data-palette='petrol'] {
  --primary: #0f5c6e;
  --accent: #e2f0f4;
  --accent-foreground: #0a3440;
  --ring: #0f5c6e;
  --chart-1: #0f5c6e;
  --sidebar-primary: #0f5c6e;
  --sidebar-accent: #e2f0f4;
  --sidebar-accent-foreground: #0a3440;
  --sidebar-ring: #0f5c6e;
}

[data-palette='ink'] {
  --primary: #1f3f7a;
  --accent: #e6ecf7;
  --accent-foreground: #14274d;
  --ring: #1f3f7a;
  --chart-1: #1f3f7a;
  --sidebar-primary: #1f3f7a;
  --sidebar-accent: #e6ecf7;
  --sidebar-accent-foreground: #14274d;
  --sidebar-ring: #1f3f7a;
}

@media screen {
  .dark[data-palette='petrol'],
  .dark [data-palette='petrol'] {
    --primary: #5ccbe0;
    --primary-foreground: #04262e;
    --accent: #1a3038;
    --accent-foreground: #d3f0f7;
    --ring: #5ccbe0;
    --chart-1: #5ccbe0;
    --sidebar-primary: #5ccbe0;
    --sidebar-primary-foreground: #04262e;
    --sidebar-accent: #1a3038;
    --sidebar-accent-foreground: #d3f0f7;
    --sidebar-ring: #5ccbe0;
  }

  .dark[data-palette='ink'],
  .dark [data-palette='ink'] {
    --primary: #8fb4ff;
    --primary-foreground: #0a1a3a;
    --accent: #1c2740;
    --accent-foreground: #dbe6ff;
    --ring: #8fb4ff;
    --chart-1: #8fb4ff;
    --sidebar-primary: #8fb4ff;
    --sidebar-primary-foreground: #0a1a3a;
    --sidebar-accent: #1c2740;
    --sidebar-accent-foreground: #dbe6ff;
    --sidebar-ring: #8fb4ff;
  }
}
```

Why this works, so you can check it rather than trust it:

- Only Clean ever carries `data-palette` (step 4). A Brutal element never
  has it, and the Brutal block sets every token above except `--chart-1`
  itself, so a Brutal public invoice inside a Petrol page keeps Carbon.
- A Clean element inside a Brutal page carries `data-style="clean"` and its
  palette. The Clean block resets it to Teal; a palette block, being later,
  then applies Petrol or Ink.
- In dark mode the dark palette blocks set a superset of the light ones, at
  higher specificity, so the light values never show through.

**Verify**: `grep -c "\[data-palette=" src/app/globals.css` → 6 after step 3
(2 light selectors, 4 dark selectors; the Sunshine ones are gone).

### Step 3: Brutal → one "Carbon" palette

In the `[data-style='brutal']` block, change only these tokens:

```css
--background: #f2eee4;
--card: #fffdf7;
--popover: #fffdf7;
--primary: #ffd400;
--secondary: #fffdf7;
--muted: #e6e0d0;
--muted-foreground: #4a4740;
--accent: #c9beff;
--destructive: #c2261a;
--sidebar: #fffdf7;
--status-overdue: #ff4d2e;
--status-sent: #5cc8ff;
--status-paid: #3ddc84;
--status-draft: #d6d2c6;
--dot: #ddd5c0;
```

Then:

1. Delete the whole `[data-style='brutal'][data-palette='sunshine'] { … }`
   block (lines 183–191).
2. In the Brutal dark block, change `--destructive: #ff6b8b;` to
   `--destructive: #ff7a66;` and leave everything else.
3. Delete the whole dark Sunshine block
   (`.dark[data-style='brutal'][data-palette='sunshine'], …`, lines 224–234).
4. Update the comment above the Brutal block: replace
   "colors picked with data-palette" with "one palette, Carbon: yellow
   actions, lilac highlights, and status colors no action or highlight
   shares".

**Verify**: `grep -n "sunshine" src/app/globals.css` → no matches.
`bun run build` → exit 0.

### Step 4: Move the palette from Brutal to Clean

1. `src/lib/appearance.ts`:
   - Replace the palette comment and constant with:

```ts
// Palettes only apply to the Clean style; Brutal has one, Carbon.
export const palettes = ['teal', 'petrol', 'ink'] as const
```

- In `defaultAppearance`, set `palette: 'teal'`.
- Replace `appearanceAttributes` and its comment with:

```ts
// The attributes globals.css keys the look off, for <html>. Clean sets its
// palette. Brutal has one palette, so it sets the style and, when Loud, the
// strength.
export function appearanceAttributes({ style, palette, strength }: Appearance) {
  if (style === 'clean') return { 'data-palette': palette }
  return {
    'data-style': style,
    ...(strength === 'loud' && { 'data-strength': strength }),
  }
}
```

- Leave `userAppearance`, `appearanceScope` and `publicAppearance` as they
  are. `appearanceScope` now gives Clean `data-style` plus `data-palette`,
  and Brutal `data-style` plus `data-strength`.

2. `src/lib/appearance.test.ts`: replace every `'emerald'` with `'teal'` and
   every `'sunshine'` with `'petrol'`, rename
   `'falls back to Clean, Emerald and Full when signed out or unset'` to use
   `Teal`, then fix the expectations the new attributes change:
   - `appearanceAttributes` for Clean (the test that expected `{}`) →
     `{ 'data-palette': 'petrol' }`. Rename the test to say Clean sets its
     palette.
   - `appearanceAttributes` for Brutal → `{ 'data-style': 'brutal' }`, and
     with Loud `{ 'data-style': 'brutal', 'data-strength': 'loud' }`. Rename
     `'sets the palette for Brutal, and the strength when Loud'` to match.
   - `appearanceScope` for Clean →
     `{ 'data-style': 'clean', 'data-palette': 'petrol' }`; for Brutal →
     `{ 'data-style': 'brutal', 'data-strength': 'full' }`.

3. `src/db/schema/auth.ts`: change the `uiPalette` line to

```ts
uiPalette: text('ui_palette', { enum: ['teal', 'petrol', 'ink'] }).default(
  'teal',
),
```

Then run `bun run db:generate`. It must write one new migration whose
only statement is
`ALTER TABLE "user" ALTER COLUMN "ui_palette" SET DEFAULT 'teal';`.
Do **not** run `bun run db:migrate`: local runs use the shared Neon dev
branch. Nothing needs the new default to pass the checks, because an old
`emerald` value reads as Teal.

4. `src/components/invoices/invoice-pdf.test.tsx` and
   `src/test/tenant-isolation.db.test.ts`: replace `'sunshine'` with
   `'petrol'` (one place and two places). They only need a valid palette
   name.

5. `src/components/settings/style-picker.tsx`:
   - Replace `paletteOptions` (keep its comment) with:

```ts
const paletteOptions: { value: Palette; label: string; swatches: string[] }[] =
  [
    { value: 'teal', label: 'Teal', swatches: ['#0b6b6b', '#e3f2f1'] },
    { value: 'petrol', label: 'Petrol', swatches: ['#0f5c6e', '#e2f0f4'] },
    { value: 'ink', label: 'Ink', swatches: ['#1f3f7a', '#e6ecf7'] },
  ]
```

- In the Palette `<Field>`, change both `appearance.style === 'clean'`
  tests (`data-disabled` and `disabled`) to
  `appearance.style === 'brutal'`, and the description to
  `Colors for the Clean style.`
- Leave the Strength field as it is (disabled for Clean).

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0;
`bun run test` → all pass; `git status --short drizzle` shows one new `.sql`
file plus the `meta` snapshot and journal.

### Step 5: Colors outside CSS

1. `src/components/invoices/invoice-pdf.tsx`:
   - `const colors = { accent: '#0b6b6b', muted: '#66635b', border: '#e2dfd6' }`
     and change its comment to
     `// Ledger's teal and warm greys; PDFs can't read the CSS theme.`
   - Under it add:

```tsx
// The Clean palettes' action colors (as in globals.css, light).
const cleanAccent: Record<Palette, string> = {
  teal: '#0b6b6b',
  petrol: '#0f5c6e',
  ink: '#1f3f7a',
}
```

- Brutal has one palette now. Replace the `brutalColors` record with
  `const carbon = { action: '#ffd400', highlight: '#c9beff', tint: '#e6e0d0' }`
  (comment: `// Brutal's one palette, Carbon (as in globals.css).`), make
  `brutalStyles` take no argument and read `carbon`, and replace the
  `brutal` object with `const brutal = brutalStyles()`.
- In `InvoicePdf`, `b` becomes
  `appearance.style === 'brutal' ? brutal : undefined`.
- The title's `style` array becomes
  `[styles.title, b ? b.title : { color: cleanAccent[appearance.palette] }, loud ? b?.loudTitle : undefined]`.

2. `src/app/layout.tsx`: `themeColor` light `'#fbfaf7'`, dark `'#111311'`.
3. `src/emails/layout.tsx`: `const primary = '#0b6b6b'`. Account emails come
   from Payably, not from a business, so they use the default palette.

**Verify**: `bun run test` → all pass (includes the PDF and email render
tests). `grep -rn "#009966\|#059669\|#020618" src --include=*.tsx --include=*.ts`
→ matches only in `src/app/opengraph-image.tsx` (out of scope).

### Step 6: Update the E2E tests

In `e2e/settings.spec.ts`, in the test
`'pick the Brutal style, saved on the account'`:

1. Replace the three Sunshine lines, the two Brutal lines between them and
   their comment:

```ts
// Palettes only color Brutal.
await expect(page.getByRole('radio', { name: 'Sunshine' })).toBeDisabled()
await page.getByRole('radio', { name: 'Brutal' }).click()
await expect(html).toHaveAttribute('data-style', 'brutal')
await page.getByRole('radio', { name: 'Sunshine' }).click()
await expect(html).toHaveAttribute('data-palette', 'sunshine')
```

with:

```ts
// Palettes color Clean; strength only applies to Brutal.
await page.getByRole('radio', { name: 'Petrol' }).click()
await expect(html).toHaveAttribute('data-palette', 'petrol')
await expect(page.getByRole('radio', { name: 'Loud' })).toBeDisabled()
await page.getByRole('radio', { name: 'Brutal' }).click()
await expect(html).toHaveAttribute('data-style', 'brutal')
await expect(html).not.toHaveAttribute('data-palette')
await expect(page.getByRole('radio', { name: 'Petrol' })).toBeDisabled()
```

2. Change the expected dark background from `'rgb(22, 19, 11)'` to
   `'rgb(18, 18, 18)'` (Brutal dark's `#121212`).
3. Change the server-HTML regex from
   `/<html[^>]*data-style="brutal" data-palette="sunshine"/` to
   `/<html[^>]*data-style="brutal"/`.
4. Near the end, after
   `await expect(html).not.toHaveAttribute('data-style')`, add
   `await expect(html).toHaveAttribute('data-palette', 'petrol')`, and
   change the comment
   `// Strength, like the palette, only applies to Brutal.` to
   `// Strength only applies to Brutal.`

In `e2e/invoices.spec.ts`, find the one line

```ts
await expect(invoice).toHaveAttribute('data-palette', 'emerald')
```

(a Brutal public invoice) and replace it with

```ts
await expect(invoice).not.toHaveAttribute('data-palette')
```

**Verify**: `bunx playwright test e2e/settings.spec.ts e2e/invoices.spec.ts`
→ all pass.

### Step 7: Look at it

Run `bun run dev`, sign in as `demo@payably.dev` / `demo-password-123`
(after `bun run db:seed` from plan 001), and open `/invoices?status=all`,
one sent invoice, and `/settings/appearance` in: Clean light and Clean dark
in each of Teal, Petrol and Ink (six), then Brutal light, Brutal dark and
Brutal Loud. You are checking for unreadable text only (light text on a
light fill, dark on dark), and that Brutal looks the same whichever palette
was saved.

**Verify**: no unreadable text in any of the nine. If you cannot run a
browser, say so in your report; do not claim this step passed.

## Test plan

- Updated: `src/lib/appearance.test.ts`, `e2e/settings.spec.ts`,
  `e2e/invoices.spec.ts` (steps 4 and 6).
- Palette names only: `src/components/invoices/invoice-pdf.test.tsx`,
  `src/test/tenant-isolation.db.test.ts`.
- Unchanged and still passing: `src/emails/emails.test.tsx`.
- `bun run test` and
  `bunx playwright test e2e/settings.spec.ts e2e/invoices.spec.ts` → all
  pass. `bun run test:db` if a database is available (it covers the
  tenant-isolation test).

## Done criteria

- [ ] `grep -n "sunshine\|emerald" src/app/globals.css src/lib/appearance.ts src/components/settings/style-picker.tsx` → no matches
- [ ] `grep -c "\[data-palette=" src/app/globals.css` → 6
- [ ] `grep -n "0b6b6b" src/app/globals.css src/emails/layout.tsx src/components/invoices/invoice-pdf.tsx` → matches in all three files
- [ ] One new migration under `drizzle/` that only sets the `ui_palette` default
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build` all exit 0
- [ ] `bunx playwright test e2e/settings.spec.ts e2e/invoices.spec.ts` → all pass
- [ ] `git status --short` shows only the in-scope files, the new migration files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The token blocks in `globals.css` are not where "Current state" says, or a
  token named in a step does not exist in its block.
- `bun run db:generate` writes anything other than the one
  `SET DEFAULT 'teal'` statement, or renumbers an existing migration.
- Signing in, or loading a page as a user whose stored palette is still
  `emerald` or `sunshine`, fails. The fallback in `userAppearance` should
  cover it; if Better Auth rejects the old value, report it rather than
  writing a data migration.
- A unit test outside the scope list asserts one of the old colors or
  palette names. Report the test; do not edit it.
- `bun run build` fails after the CSS change.
- Step 7 shows unreadable text. Report the page, theme and element; do not
  invent a new color.
- You feel the need to change a component file to make a color work.

## Maintenance notes

- Contrast, as computed for this plan (text on background). Shared Ledger
  base: muted text `#66635b` on `#fbfaf7` 5.8:1 and on `#f1efe9` 5.2:1,
  destructive `#b42318` with white 6.6:1; dark muted `#a3a69c` on `#111311`
  7.6:1, dark destructive text `#f97066` on `#191c19` 6.2:1.
  Each Clean palette, lowest pair first:

  | Palette | Light: lowest pair                | White on primary | Dark: lowest pair            | Text on dark primary |
  | ------- | --------------------------------- | ---------------- | ---------------------------- | -------------------- |
  | Teal    | `#0b6b6b` on tint `#e3f2f1` 5.5:1 | 6.3:1            | `#3dd6c6` on `#1b3231` 7.5:1 | 8.7:1                |
  | Petrol  | `#0f5c6e` on tint `#e2f0f4` 6.5:1 | 7.6:1            | `#5ccbe0` on `#1a3038` 7.3:1 | 8.4:1                |
  | Ink     | `#1f3f7a` on tint `#e6ecf7` 8.6:1 | 10.2:1           | `#8fb4ff` on `#1c2740` 7.2:1 | 8.3:1                |

  Brutal — ink `#0a0a0a` on yellow 13.8:1, on lilac 11.6:1, on overdue
  `#ff4d2e` 6.0:1; destructive `#c2261a` with white 5.9:1; dark destructive
  `#ff7a66` on `#121212` 7.3:1. Any new color must be checked the same way.

- In Clean, the Paid badge and the part-paid outline use the primary color
  (`src/components/invoices/invoice-status.tsx`), so "paid" follows the
  palette. That is intended.
- A fourth palette is one name in `palettes` and the schema enum, two CSS
  blocks, one `paletteOptions` row and one `cleanAccent` entry.
- There are now nine looks (three Clean palettes in light and dark, Brutal
  light, dark and Loud) and still no visual test. See "Findings found but
  not planned" in `plans/README.md`.
- Deferred on purpose:
  - Rewriting stored `emerald` / `sunshine` values. They fall back to Teal;
    a cleanup `UPDATE` can ride along with a later migration.
  - Brand assets: `logo.tsx`, the generated icons, the share image
    (`opengraph-image.tsx`) still use the old slate and emerald. They no
    longer match the default palette, Teal.
  - Identity work recommended for later: statuses as rubber stamps, a
    receipt edge on the invoice card, mono figures in Clean.
- Reviewer: look at the public invoice page (`/i/<token>`) and a downloaded
  PDF in Clean with each palette and in "Match my style". They are what
  clients see.
- `src/components/invoices/money-stat.tsx` (from `feat/dashboard`) uses
  `text-primary` for "Paid this month" in Clean and the status tokens in
  Brutal. Both keep working with the new values.
