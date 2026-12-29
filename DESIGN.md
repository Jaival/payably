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

## Typography

- **Always use `Plus Jakarta Sans` (`--font-heading`), `Instrument Sans` (`--font-sans`), and `Geist Mono` (`--font-figures`) across every style (`clean` Ledger, `split`, `brutal`, and Brutal PDFs). Never introduce `Space Grotesk`, `JetBrains Mono`, or `Inter` in app UI, and never put Brutal on a different font stack.**
  Why: `Space Grotesk` and `JetBrains Mono` felt too stylized and code-heavy; `Plus Jakarta Sans` + `Instrument Sans` + `Geist Mono` gives calmer, sharper proportions, and one unified stack avoids jarring font jumps when switching styles. Enforced by `src/test/design-tokens.test.ts`.
  <!-- 2026-12-17: "can we use different fonts?" / "i like D both lets see if we can use differrent font than JB mono" / "lets do geist mono lets change Brutal too" -->

## Spacing & layout

- **Signed-in list and summary pages always use the slim left sidebar rail (with the primary `+ New invoice` CTA pinned in the rail on desktop, never duplicated in desktop page headers) and zero-card ruled register tables (`border-y bg-card brutal:panel` with a `1px` `border-foreground` header rule) rather than wrapping lists in boxed cards.**
  Why: keeps dense financial lists scannable like a ledger and avoids card-on-card chrome or duplicate primary CTAs on desktop. Mobile headers (`md:hidden`) keep `+ New invoice` reachable when the sidebar is collapsed into a sheet.
  <!-- 2026-12-17: "layout direction 1+3" / "Mix A (Ledger First) + Mix C use can select between them" -->

## Surfaces

- **Every status badge and cashflow/summary surface must handle all three account styles via `src/app/globals.css` tokens and nearest-ancestor variants (`clean` Ledger = uppercase mono rubber stamps + ruled 3-col strip with embedded 6px bar; `split` = sentence-case filled pills + open 9px bar; `brutal` = Carbon 2px ink borders, hard shadows, and loud non-colliding fills, with optional Loud mode adding dotted paper, tilted titles/badges, and stickers).**
  Why: Ledger (`clean`) and Split (`split`) are co-equal selectable Clean modes alongside Brutal (`brutal`), so styling only one mode causes visual drift across user preferences and nested public invoices (`/i/[token]`).
  <!-- 2026-12-17: "Mix A (Ledger First) + Mix C use can select between them" -->

- **Keep the Payably mark frameless — the jagged 3-tooth receipt silhouette directly in `fill-primary` / `stroke-primary-foreground` (plus `brutal:stroke-foreground` in Brutal), never wrapped inside a dark rounded box container.**
  Why: drops the generic dark-squircle SaaS icon look, stays legible at 16px favicon size, and adapts automatically to Teal, Petrol, Ink, dark mode, and Carbon.
  <!-- 2026-12-17: "logo D" -->

- **Sent and public invoice sheets end in a screen-only perforated tear edge (`receipt-tear`, hidden on `print:` and `brutal:`).**
  Why: ties the invoice document directly to Payably's torn-slip mark while keeping printed pages and Brutal's thick bottom border clean.
  <!-- 2026-12-17: "layout direction 1+3" / "Mix A (Ledger First) + Mix C use can select between them" -->

- **A 404 is a Payably document with something missing. Signed-in users get the "Register gap" (`RegisterGap`): a ledger page whose entry 0404 is struck out with the bookkeeper's Z, between rows that link to Dashboard, Invoices, Clients and Settings; a missing invoice or client keeps the sidebar. Everyone else gets the "Torn page" (`TornPage`): a giant 404 on ruled paper, torn along the logo's teeth. A broken `/i/[token]` link is always the Torn page, and points the client to the sender, never to signing in or up. Copy never says whether a record exists in another business.**
  Why: signed-in users need a way back to work, and first-time visitors remember the picture. All directions, in every style and mode, are in `docs/design/mockups/not-found.html`; "Zero invoice" (C) is kept there as a spare and is not built.
  <!-- 2026-12-29: "i like all three save them" / "use A for signed-in users and B for everyone else" -->

## Color

- **Clean (`clean` Ledger) and Split (`split`) share Plan 005's warm-paper base (`#fbfaf7` light / `#111311` dark) with three selectable palettes: Teal (`#0b6b6b` / `#3dd6c6`, default), Petrol (`#0f5c6e` / `#5ccbe0`), and Ink (`#1f3f7a` / `#8fb4ff`). Brutal uses one palette, Carbon (`#ffd400` actions, `#c9beff` nav highlights, `#ff4d2e` overdue, `#5cc8ff` sent, `#3ddc84` paid, `#d6d2c6` draft). Retired `emerald` / `sunshine` tokens must never be reintroduced (enforced by `src/test/design-tokens.test.ts`).**
  Why: guarantees WCAG AA ≥ 4.5:1 text contrast on every pair and eliminates Brutal Sunshine's pink-nav vs. pink-overdue collision.
  <!-- 2026-12-17: "the colours change plan 005, i want you to run $ui-pass skill on the whole app with this plan 005" -->

## Accessibility

- **Signed-in pages always expose a `<nav aria-label="Main">` sidebar landmark and a first-tab-stop `Skip to content` link to `#main-content` (`e2e/a11y.spec.ts`).**
  Why: lets keyboard and screen-reader users jump past the sidebar on every page.
