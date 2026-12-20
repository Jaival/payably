# Handoff: privacy policy, terms and Impressum (2026-12-20)

ROADMAP Phase 4, step 7, "Privacy policy and terms". Branch `feat/privacy-and-terms`.

## Done

- [PR #61](https://github.com/Jaival/payably/pull/61) (`d76151f`): Sentry gets no client data or invoice links, and session replay is gone. Merged, and this branch has it.
- Pages `/privacy`, `/terms` and `/impressum`, linked from the landing page, sign-up, sign-in and the public invoice. An acceptance notice in the auth form. `e2e/legal.spec.ts` and three new public entries in `src/test/auth-guard.test.ts`.
- Law and provider research with sources: `docs/research/2026-12-20-legal-pages-germany.md`.
- On the final text: format, lint, typecheck, 140 unit tests, build and the full E2E suite pass.
- The postal address comes from `OPERATOR_ADDRESS`, not the public repo. See `docs/devops/01-managed.md`.

- The user approved the changed text. Vercel is on Pro, so its data agreement applies and server logs stay 1 day.
- The landing page keeps its email claim, with a "Work in progress" note. Remove the note when email goes live.

## Next

1. `OPERATOR_ADDRESS` is set in Vercel Production. The Vercel project is now `payably`, at `payably.vercel.app`. Before the PR merges, the user adds `https://payably.vercel.app/api/auth/callback/google` in Google Cloud. After it, redirect `invoicely-roan.vercel.app` to the new URL (308), so sent invoice links still work.
2. Update the GitHub homepage URL after the merge.

## Gotchas

- The user paused the cross-check skill on 2026-12-20. Skip it until they resume it.
- Never guess the operator's details, and say the draft is not legal advice.
- Stripe payments and live email do not exist yet. Do not describe them as working.
- Run the app with a throwaway local Postgres 18 in Docker, never `.env.local`. Set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to localhost, because `drizzle.config.ts` prefers the second.
- Another process held port 3000, so E2E ran on 3107 with a temporary Playwright config. Docker Desktop may need a start.
- Commits are GPG-signed and commitlint limits body lines to 100 characters. If signing times out, ask with `request_secret` (delivery `file`). Never skip signing.
- `docs/readme-real-features` (`38c4a9d`) also edits the ROADMAP launch checklist. Expect a small conflict.
- #61 has its own worktree, `D:\t3\worktrees\invoicely\payably-sentry-privacy`. #61 is merged; offer to remove it.

## Read first

- `src/lib/legal.ts`
- `src/app/(legal)/privacy/page.tsx`
- `src/app/(legal)/terms/page.tsx`
- `src/app/(legal)/impressum/page.tsx`
- `docs/research/2026-12-20-legal-pages-germany.md`
