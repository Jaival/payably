# Plan 005: New colors — a "Ledger" Clean theme and one "Carbon" Brutal palette

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- src/app/globals.css src/app/layout.tsx src/components/settings/style-picker.tsx src/components/invoices/invoice-pdf.tsx src/emails/layout.tsx e2e/settings.spec.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (visual change across the whole app; no visual tests exist)
- **Depends on**: plans/001-seed-demo-data.md (needed to look at the result with data)
- **Category**: direction
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

The app has two looks. "Clean" is the stock shadcn/ui Neutral + Slate theme
with an emerald button: it looks like every other shadcn app, and its light
primary button has about 3.5:1 text contrast (WCAG AA needs 4.5:1). "Brutal"
is well built but uses the standard neo-brutalist colors, and its "Sunshine"
palette highlights the current page in a pink that is almost the same as the
"overdue" status pink (#ff7ab6 next to #ff5c8a), so "you are here" and "this
is late" look alike. The owner chose new colors: a warm-paper, deep-green
"Ledger" look for Clean, and one Brutal palette, "Carbon", whose action and
highlight colors never match a status color. Every text pair below was
checked at 4.5:1 or better.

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
 * Invoicely theme, built on shadcn/ui tokens.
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
  The palette is stored on the user row (`ui_palette` column) and emitted as
  a `data-palette` attribute. **This plan leaves that model alone**: the
  attribute and the stored value stay, but CSS stops reading them, so both
  stored values show the same Carbon colors.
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
- `e2e/settings.spec.ts` (one test)

**Out of scope** (do NOT touch):

- `src/lib/appearance.ts`, `src/lib/appearance.test.ts`, `src/lib/auth.ts`,
  `src/db/schema/auth.ts`, `drizzle/**` — the palette stays in the data
  model. Removing it needs a database migration and is deferred.
- `e2e/invoices.spec.ts` — it asserts `data-palette="emerald"` on a public
  invoice; that attribute is still emitted, and another branch edits the
  file.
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
  `feat(ui): one Carbon palette for the Brutal style`.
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
--primary: #0b6e4f;
--primary-foreground: #ffffff;
--secondary: #f1efe9;
--secondary-foreground: #1a1a17;
--muted: #f1efe9;
--muted-foreground: #66635b;
--accent: #e7f3ec;
--accent-foreground: #0a3d2c;
--destructive: #b42318;
--border: #e2dfd6;
--input: #cfcabd;
--ring: #0b6e4f;
--chart-1: #0b6e4f;
--sidebar: #f6f4ee;
--sidebar-foreground: #1a1a17;
--sidebar-primary: #0b6e4f;
--sidebar-primary-foreground: #ffffff;
--sidebar-accent: #e7f3ec;
--sidebar-accent-foreground: #0a3d2c;
--sidebar-border: #e2dfd6;
--sidebar-ring: #0b6e4f;
```

Replace the comment above the block (lines 50–54) with:

```css
/*
 * Invoicely theme, built on shadcn/ui tokens. Clean is "Ledger": warm paper,
 * near-black ink and a deep green for actions, in light and dark. Radius 0.
 * Also the Clean style on an element inside Brutal. Every text pair is at
 * least 4.5:1.
 */
```

**Verify**: `grep -c "oklch" src/app/globals.css` is lower than before, and
`grep -n "0b6e4f" src/app/globals.css` shows the lines above.

### Step 2: Clean dark

In the `.dark, .dark [data-style='clean']` block, set:

```css
--background: #111311;
--foreground: #ecebe4;
--card: #191c19;
--card-foreground: #ecebe4;
--popover: #191c19;
--popover-foreground: #ecebe4;
--primary: #4ade9a;
--primary-foreground: #06281b;
--secondary: #232723;
--secondary-foreground: #ecebe4;
--muted: #232723;
--muted-foreground: #a3a69c;
--accent: #1f3329;
--accent-foreground: #d5f5e3;
--destructive: #f97066;
--ring: #4ade9a;
--chart-1: #4ade9a;
--sidebar: #191c19;
--sidebar-foreground: #ecebe4;
--sidebar-primary: #4ade9a;
--sidebar-primary-foreground: #06281b;
--sidebar-accent: #1f3329;
--sidebar-accent-foreground: #d5f5e3;
--sidebar-ring: #4ade9a;
```

Leave `--border`, `--input`, `--sidebar-border` (the translucent white
values) and `--chart-2` to `--chart-5` as they are.

**Verify**: `grep -n "4ade9a" src/app/globals.css` shows the lines above.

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

### Step 4: Remove the Palette picker

In `src/components/settings/style-picker.tsx`:

1. Delete the `paletteOptions` constant and its comment.
2. Delete the whole Palette `<Field>` (the one containing
   `id="palette-label"`, through its closing `</Field>`).
3. Remove `Palette` from the type import on line 6 (keep `Appearance`,
   `Strength`, `Style`).

The `appearance` state still carries a `palette`; `saveAppearance` still
receives and saves it. That is intended.

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0;
`grep -n "palette-label" src/components/settings/style-picker.tsx` → no matches.

### Step 5: Colors outside CSS

1. `src/components/invoices/invoice-pdf.tsx`:
   - `const colors = { accent: '#0b6e4f', muted: '#66635b', border: '#e2dfd6' }`
     and change its comment to
     `// Ledger's green and warm greys; PDFs can't read the CSS theme.`
   - Both entries of `brutalColors` become
     `{ action: '#ffd400', highlight: '#c9beff', tint: '#e6e0d0' }` (keep the
     two keys `emerald` and `sunshine`; the type needs both). Add the comment
     `// One palette now (Carbon); both saved names show it.` above the object.
2. `src/app/layout.tsx`: `themeColor` light `'#fbfaf7'`, dark `'#111311'`.
3. `src/emails/layout.tsx`: `const primary = '#0b6e4f'`.

**Verify**: `bun run test` → all pass (includes the PDF and email render
tests). `grep -rn "#009966\|#059669\|#020618" src --include=*.tsx --include=*.ts`
→ matches only in `src/app/opengraph-image.tsx` (out of scope).

### Step 6: Update the E2E test

In `e2e/settings.spec.ts`, in the test
`'pick the Brutal style, saved on the account'`:

1. Replace the three Sunshine lines and their comment:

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
// Strength only applies to Brutal.
await expect(page.getByRole('radio', { name: 'Loud' })).toBeDisabled()
await page.getByRole('radio', { name: 'Brutal' }).click()
await expect(html).toHaveAttribute('data-style', 'brutal')
```

2. Change the expected dark background from `'rgb(22, 19, 11)'` to
   `'rgb(18, 18, 18)'` (Brutal dark's `#121212`).
3. Change the server-HTML regex from
   `/<html[^>]*data-style="brutal" data-palette="sunshine"/` to
   `/<html[^>]*data-style="brutal"/`.
4. Near the end, change the comment
   `// Strength, like the palette, only applies to Brutal.` to
   `// Strength only applies to Brutal.`

**Verify**: `bunx playwright test e2e/settings.spec.ts` → all pass.

### Step 7: Look at it

Run `bun run dev`, sign in as `demo@invoicely.dev` / `demo-password-123`
(after `bun run db:seed` from plan 001), and open `/invoices?status=all`,
one sent invoice, and `/settings/appearance` in: Clean light, Clean dark,
Brutal light, Brutal dark, Brutal Loud. You are checking for unreadable text
only (light text on a light fill, dark on dark).

**Verify**: no unreadable text in any of the five. If you cannot run a
browser, say so in your report; do not claim this step passed.

## Test plan

- Updated: `e2e/settings.spec.ts` (step 6).
- Unchanged and still passing: `src/lib/appearance.test.ts` (the palette
  model is untouched), `src/components/invoices/invoice-pdf.test.tsx`,
  `src/emails/emails.test.tsx`.
- `bun run test` and `bunx playwright test e2e/settings.spec.ts` → all pass.

## Done criteria

- [ ] `grep -n "sunshine" src/app/globals.css` → no matches
- [ ] `grep -n "0b6e4f" src/app/globals.css src/emails/layout.tsx src/components/invoices/invoice-pdf.tsx` → matches in all three files
- [ ] `grep -n "palette-label" src/components/settings/style-picker.tsx` → no matches
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build` all exit 0
- [ ] `bunx playwright test e2e/settings.spec.ts` → all pass
- [ ] `git status --short` shows only the six in-scope files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The token blocks in `globals.css` are not where "Current state" says, or a
  token named in a step does not exist in its block.
- A unit test asserts one of the old colors (none did at the planned
  commit). Report the test; do not edit tests outside the scope list.
- `bun run build` fails after the CSS change.
- Step 7 shows unreadable text. Report the page, theme and element; do not
  invent a new color.
- You feel the need to change a component file to make a color work.

## Maintenance notes

- Contrast, as computed when this plan was written (text on background):
  Clean light — primary button white on `#0b6e4f` 6.3:1, muted text
  `#66635b` on `#fbfaf7` 5.8:1 and on `#f1efe9` 5.2:1, destructive `#b42318`
  with white 6.6:1. Clean dark — `#06281b` on `#4ade9a` 9.2:1, muted
  `#a3a69c` on `#111311` 7.6:1, destructive text `#f97066` on `#191c19`
  6.2:1. Brutal — ink `#0a0a0a` on yellow 13.8:1, on lilac 11.6:1, on
  overdue `#ff4d2e` 6.0:1; destructive `#c2261a` with white 5.9:1; dark
  destructive `#ff7a66` on `#121212` 7.3:1. Any new color must be checked
  the same way.
- Deferred on purpose:
  - Removing the palette from the data model (`palettes` in
    `src/lib/appearance.ts`, the `ui_palette` column, the Better Auth
    `additionalFields`). It needs an expand-only migration plan.
  - Brand assets: `logo.tsx`, the generated icons, the share image
    (`opengraph-image.tsx`) still use the old slate and emerald.
  - Identity work recommended for later: statuses as rubber stamps, a
    receipt edge on the invoice card, mono figures in Clean.
- Reviewer: look at the public invoice page (`/i/<token>`) and a downloaded
  PDF in both Clean and "Match my style". They are what clients see.
- The `feat/dashboard` branch adds `src/components/invoices/money-stat.tsx`,
  which uses `text-primary` for "Paid this month" in Clean and the status
  tokens in Brutal. Both keep working with the new values.
