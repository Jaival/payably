# Payably

> NOTE: This is a project for my learning. I will be adding the features while learning so they can be implemented in a dumb way.

- Save time and get paid faster with the easiest-to-use SaaS invoicing application on the market.
- Create professional invoices in minutes with our customizable templates and drag-and-drop interface. No accounting or design experience required.
- Send invoices instantly via email, text, or print. Track payments and set up reminders to ensure you never miss a beat.

### Features:

- Easy-to-use interface
- Customizable invoice templates
- Drag-and-drop functionality
- Instant invoicing via email, text, or print
- Payment tracking and reminders

### Benefits:

- Save time and get paid faster
- Create professional invoices in minutes
- No accounting or design experience required
- Track your finances and improve cash flow

### Roadmap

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

Stop with `docker compose down`; add `-v` to delete the database volume.

## Scripts

| Command                 | What it does                             |
| ----------------------- | ---------------------------------------- |
| `bun run dev`           | Start the dev server                     |
| `bun run build`         | Production build                         |
| `bun run start`         | Serve the production build               |
| `bun run lint`          | ESLint                                   |
| `bun run typecheck`     | TypeScript type check                    |
| `bun run format`        | Format with Prettier                     |
| `bun run test`          | Unit tests (Vitest)                      |
| `bun run test:e2e`      | End-to-end tests (Playwright)            |
| `bun run commit`        | Conventional commit via Commitizen       |
| `bun run db:generate`   | Generate a migration from schema changes |
| `bun run db:migrate`    | Apply pending migrations                 |
| `bun run db:seed`       | Seed a demo user and organization        |
| `bun run db:studio`     | Browse the database in Drizzle Studio    |
| `bun run auth:generate` | Regenerate the Better Auth tables        |

Run `bunx playwright install chromium` once before the first E2E run.

## Contributing

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and are checked by commitlint. CI runs formatting, lint, typecheck, unit tests, build, and E2E on every pull request.
