# Plan 006: The app's main menu is a navigation landmark and pages have a skip link

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0c0c28f..HEAD -- src/components/app/app-sidebar.tsx "src/app/(app)/layout.tsx"`
> If either file changed since this plan was written, compare the "Current
> state" excerpts against the live code before proceeding; on a mismatch,
> treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt (accessibility)
- **Planned at**: commit `0c0c28f`, 2026-11-11

## Why this matters

A screen-reader user moves around a page by landmarks. On a signed-in page
the landmarks today are `main`, `header`, a `nav` for the breadcrumb and (in
settings) a `nav` for the settings menu. The sidebar's main menu (Dashboard,
Invoices, Clients, Settings) is a plain list with no `nav` around it, so it
can't be jumped to. A keyboard user must also Tab through the whole sidebar
on every page before reaching the content, because there is no "Skip to
content" link. Both are small, standard fixes.

## Current state

- `src/components/app/app-sidebar.tsx` — the sidebar. The two menu groups
  sit directly in `SidebarContent`:

```tsx
// src/components/app/app-sidebar.tsx:55-58
<SidebarContent>
  <NavGroup items={mainNav} />
  <NavGroup items={secondaryNav} className="mt-auto" />
</SidebarContent>
```

`SidebarContent` (in `src/components/ui/sidebar.tsx`) is a `div` with the
classes `flex min-h-0 flex-1 flex-col gap-2 overflow-auto …`. The second
group's `mt-auto` pushes "Settings" to the bottom, so any wrapper must
itself be a full-height flex column or that layout breaks.

- `src/app/(app)/layout.tsx` — the signed-in shell:

```tsx
// src/app/(app)/layout.tsx:23-34
return (
  <SidebarProvider defaultOpen={defaultOpen}>
    <AppSidebar
      organizationName={activeOrganization?.name ?? 'My business'}
      user={{ name: user.name, email: user.email, image: user.image }}
    />
    <SidebarInset className="loud:bg-dots">
      <AppHeader />
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
    </SidebarInset>
  </SidebarProvider>
)
```

`SidebarInset` renders the page's `<main>` element.

- An existing, correct example of a labelled nav in this repo:
  `src/components/settings/settings-nav.tsx:19-22`
  (`<nav aria-label="Settings" className="…">`).
- E2E tests are Playwright files in `e2e/`. `signUp(page)`, `test` and
  `expect` come from `e2e/fixtures.ts`; `signUp` ends on `/dashboard`.
- Code style: no semicolons, single quotes, 2 spaces; Tailwind classes; the
  Prettier Tailwind plugin sorts class names (run Prettier on files you
  edit).

## Commands you will need

- Format: `bunx prettier --write <the files you edited>`; check with
  `bun run format:check` → exit 0
- Lint: `bun run lint` → exit 0
- Typecheck: `bun run typecheck` → exit 0
- Unit tests: `bun run test` → all pass
- E2E: `bunx playwright test e2e/a11y.spec.ts e2e/settings.spec.ts` → all
  pass (needs `.env.local`, and `bunx playwright install chromium` once)

## Scope

**In scope** (the only files you should modify):

- `src/components/app/app-sidebar.tsx`
- `src/app/(app)/layout.tsx`
- `e2e/a11y.spec.ts` (create)

**Out of scope** (do NOT touch):

- `src/components/ui/sidebar.tsx` — the shadcn/ui primitive; other code
  depends on its markup.
- `src/components/ui/card.tsx` — card titles are `div`s, so pages have one
  heading only. Fixing that touches every card and two pages that nest an
  `h1` inside a card title; it is deferred.
- The public invoice page (`src/app/i/**`) and the auth pages — they have no
  sidebar.
- `AGENTS.md` and `.claude/` — untracked on purpose; never commit them.

## Git workflow

- Branch: `fix/nav-landmark-skip-link` from `main`.
- Conventional commits, checked by commitlint. Suggested:
  `fix(a11y): main menu landmark and a skip link`.
- Never run `git stash -u` in this repo.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Wrap the menu groups in a labelled nav

In `src/components/app/app-sidebar.tsx`, change the `SidebarContent`
children to:

```tsx
<SidebarContent>
  {/* A full-height column, so Settings still sits at the bottom. */}
  <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-2">
    <NavGroup items={mainNav} />
    <NavGroup items={secondaryNav} className="mt-auto" />
  </nav>
</SidebarContent>
```

**Verify**: `bun run typecheck` → exit 0; `bun run lint` → exit 0.

### Step 2: Add the skip link and its target

In `src/app/(app)/layout.tsx`:

1. Give the content `div` an id and make it focusable by script:

```tsx
<div
  id="main-content"
  tabIndex={-1}
  className="flex flex-1 flex-col gap-6 p-4 outline-none md:p-6"
>
  {children}
</div>
```

2. Add the link as the first child of `SidebarProvider`, before
   `<AppSidebar …>`. It is a plain `<a>` (not `next/link`), fixed off-screen
   until it has focus:

```tsx
{
  /* First in tab order: jumps past the sidebar to the page. */
}
;<a
  href="#main-content"
  className="fixed top-2 left-2 z-50 -translate-y-16 border bg-background px-3 py-2 text-sm font-medium focus:translate-y-0"
>
  Skip to content
</a>
```

Run `bunx prettier --write "src/app/(app)/layout.tsx" src/components/app/app-sidebar.tsx`.

**Verify**: `bun run format:check` → exit 0; `bun run typecheck` → exit 0.

### Step 3: Add the E2E test

Create `e2e/a11y.spec.ts`:

```ts
import { expect, signUp, test } from './fixtures'

test('the main menu is a landmark, and a skip link leads to the page', async ({
  page,
}) => {
  await signUp(page)

  const menu = page.getByRole('navigation', { name: 'Main' })
  for (const name of ['Dashboard', 'Invoices', 'Clients', 'Settings']) {
    await expect(menu.getByRole('link', { name })).toBeVisible()
  }

  // The first Tab stop on a fresh page.
  await page.goto('/invoices')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
})
```

**Verify**: `bunx playwright test e2e/a11y.spec.ts` → 1 passed.

### Step 4: Check the sidebar layout did not move

**Verify**: `bunx playwright test e2e/settings.spec.ts` → all pass (it
clicks "Settings" in the sidebar). If you can run a browser, also confirm
"Settings" is still at the bottom of the sidebar, above the account menu,
with the sidebar expanded and collapsed.

## Test plan

- New: `e2e/a11y.spec.ts` (step 3).
- Existing: `e2e/settings.spec.ts` still passes; `bun run test` still passes.

## Done criteria

- [ ] `grep -n 'aria-label="Main"' src/components/app/app-sidebar.tsx` → one match
- [ ] `grep -n 'href="#main-content"' "src/app/(app)/layout.tsx"` → one match
- [ ] `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test` all exit 0
- [ ] `bunx playwright test e2e/a11y.spec.ts e2e/settings.spec.ts` → all pass
- [ ] `git status --short` shows only the three in-scope files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The excerpts above don't match the live files.
- In step 3, the skip link is not the first Tab stop in the production build
  (`CI=1` run) — something else was added before it; report what has focus.
- After pressing Enter, `#main-content` is not focused. Do not add
  JavaScript focus handling; report it.
- "Settings" no longer sits at the bottom of the sidebar.

## Maintenance notes

- Anything added to `SidebarProvider` before the skip link breaks "first
  Tab stop"; the E2E test will say so.
- Deferred: heading structure. `CardTitle` renders a `div`, so most pages
  expose a single `h1` and no `h2`s. A follow-up should let `CardTitle`
  render a heading where it is one, without nesting the `h1`s that the
  invoice page and the public invoice put inside a card title.
- Deferred: an automated accessibility scan (axe) in E2E, to catch contrast
  and labelling regressions across the themes.
