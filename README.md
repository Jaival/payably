# Payably

Invoicing for freelancers: create invoices, send them to clients, and see who owes you money.

> NOTE: This is a project for my learning. I will be adding the features while learning so they can be implemented in a dumb way.

## Features

- **Invoices**: line items with tax and discounts, a currency per invoice, automatic numbering, drafts, duplicating and voiding
- **Sending**: email with the PDF attached, or a private link your client can open, print and download without an account
- **Payment reminders**: emails to clients on the days you pick, before and after the due date, until the invoice is paid
- **Payments**: record full or partial payments by hand, with the balance and an activity log on each invoice
- **Invoice list**: overdue first, with search, filters and sorting
- **Dashboard**: outstanding, overdue and paid this month, per currency
- **Clients**: contact details, tax ID and private notes
- **Business profile**: logo, address, tax ID, default currency, invoice prefix and time zone
- **Appearance**: light and dark mode and three styles; public invoices and PDFs can match yours
- **Account**: sign in with email or Google, download your data, delete your account

Not built yet: online payments, recurring invoices and teams.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the phased plan and [docs/devops/](docs/devops/) for the DevOps guides.

## Tech stack

Next.js (App Router) · React · TypeScript · Tailwind CSS v4 · shadcn/ui · Postgres (Neon) · Drizzle · Better Auth · Bun · Vitest · Playwright

## Getting started

Requires [Bun](https://bun.sh) and Node.js 20.9+.

```bash
bun install
cp .env.example .env.local   # then fill in DATABASE_URL and BETTER_AUTH_SECRET
bun run db:migrate
bun run db:seed              # optional: demo@payably.dev / demo-password-123
bun run dev
```

Schema changes: edit `src/db/schema`, run `bun run db:generate`, commit the new file in `drizzle/`.
Vercel applies pending migrations before each build: production migrates the `production` Neon branch, previews migrate the shared `dev` branch.
Keep migrations backward compatible: the previous deployment keeps serving while the new one builds.

Open [http://localhost:3000](http://localhost:3000).

## Run with Docker

Runs the app against a local Postgres 18. No Bun or Node needed on the host.

```bash
cp .env.example .env         # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Compose starts `db`, runs the one-shot `migrate` service once `db` is healthy, then starts `web`. Compose sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for the containers, so the values in `.env` for those two are ignored. Google sign-in stays off until its keys are in `.env`.

The `web` image is multi-stage, runs as the non-root `node` user and holds no secrets. Size: 453 MB, against 3.74 GB for a single-stage build that ships the whole build tree.

The port is open only to your own machine. To serve other people, put a reverse proxy in front that sets `x-forwarded-for` to the visitor's address and drops the value they send: the sign-in rate limits count by that header.

Stop with `docker compose down`; add `-v` to delete the database volume.

## Scripts

| Command                 | What it does                                      |
| ----------------------- | ------------------------------------------------- |
| `bun run dev`           | Start the dev server                              |
| `bun run build`         | Production build                                  |
| `bun run start`         | Serve the production build                        |
| `bun run lint`          | ESLint                                            |
| `bun run typecheck`     | TypeScript type check                             |
| `bun run format`        | Format with Prettier                              |
| `bun run test`          | Unit tests (Vitest)                               |
| `bun run test:db`       | Database tests, on a migrated Postgres            |
| `bun run test:e2e`      | End-to-end tests (Playwright)                     |
| `bun run commit`        | Conventional commit via Commitizen                |
| `bun run db:generate`   | Generate a migration from schema changes          |
| `bun run db:migrate`    | Apply pending migrations                          |
| `bun run db:seed`       | Seed a demo user with sample clients and invoices |
| `bun run db:studio`     | Browse the database in Drizzle Studio             |
| `bun run auth:generate` | Regenerate the Better Auth tables                 |

Run `bunx playwright install chromium` once before the first E2E run.

## Contributing

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and are checked by commitlint. CI runs formatting, lint, typecheck, unit and database tests, build, and E2E on every pull request.
