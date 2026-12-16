# Payably Design System

## Product identity

- **What it does and for whom**: Invoicing SaaS for solo freelancers (teams later) — manage clients, draft and send invoices (PDF + live public link), record manual/online payments, and chase overdue balances.
- **How it should feel**: Tactile, crisp, decisive daily workbench ("who owes me, who's late") — warm-paper precision by default, with an optional high-contrast Split layout and a bold Carbon Brutal mode.
- **Real-world anchor**: Ruled accounting ledgers, printed paper invoices, tear-off receipt slips (matching Payably's frameless receipt mark), and rubber status stamps.
- **Constraints**:
  - Next.js 16 App Router, Tailwind CSS v4, shadcn/ui, `next-themes` (light/dark stays separate in the browser; style/palette/strength live on the user account).
  - WCAG AA text contrast ≥ 4.5:1 across every theme, palette, and mode (Ledger Teal/Petrol/Ink light & dark, Carbon Brutal light & dark).
  - Public invoice (`/i/[token]`) and `@react-pdf/renderer` PDF stay in sync with the business's Clean / Match-my-style setting and print cleanly on white paper.
  - Zero new database columns for layout variants: `ui_style` holds `'clean' | 'split' | 'brutal'`, `ui_palette` holds `'teal' | 'petrol' | 'ink'`, `ui_strength` holds `'full' | 'loud'`.

## Picked direction (UI pass — 2026-12-17)

- **Logo**: **Logo D — Frameless Slip** — drops the generic dark rounded box; the jagged 3-tooth receipt silhouette itself is the mark, adapting to `var(--primary)` / `var(--primary-foreground)` across Ledger (Teal/Petrol/Ink) and Carbon Brutal (`#ffd400` + `#0a0a0a` stroke).
- **Selectable Clean styles**: Users pick between **Ledger** (`clean`, default — Mix A) and **Split** (`split` — Mix C), both sharing Plan 005's Ledger warm paper (`#fbfaf7` / `#111311`) and 3 palettes (**Teal** `#0b6b6b`, **Petrol** `#0f5c6e`, **Ink** `#1f3f7a`), plus **Brutal** (`brutal` — Plan 005 **Carbon** `#ffd400` + `#c9beff`).
  - **Ledger (Mix A, default)**: Slim sidebar rail with pinned `+ New invoice`, ruled 3-column balance strip with an embedded 6px proportional cashflow bar, full ruled register table, uppercase rubber-stamp status badges, and torn-edge invoice sheets.
  - **Split (Mix C)**: Same slim sidebar rail and full ruled register table, with an open 9px proportional cashflow bar + inline legend and high-contrast filled status badges.
  - **Brutal (Carbon)**: Thick black/cream borders, hard offset shadows, yellow actions, lilac nav highlights, non-colliding status fills, optional Loud mode.
- **Typography**: `Plus Jakarta Sans` for headings/display, `Instrument Sans` for body/forms, and `Geist Mono` for all figures, invoice numbers, and dates across every style (including Brutal PDFs).
- **Accessibility**: Main sidebar navigation landmark (`<nav aria-label="Main">`), first-tab-stop `Skip to content` link to `#main-content`, AA contrast on every pair.
