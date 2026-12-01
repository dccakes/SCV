# OSWP — The Open Source Wedding Project

**Plan your wedding without handing your guest list to a SaaS company.**

OSWP is an AI-native, self-hostable wedding planning platform. It handles guest management, RSVP collection, vendor tracking, and your wedding website — with Etta, an AI wedding assistant built in. You own your data, your schema, and your deployment.

[![License: PolyForm Noncommercial](https://img.shields.io/badge/license-PolyForm%20Noncommercial-blue)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)

---

## Try it live

**[oswp.carvallo.io](https://oswp.carvallo.io)** — a live demo running on real infrastructure. Log in as Shrek & Fiona and explore the full app: guest list, RSVPs, vendor tracking, wedding website, and Etta AI assistant.

| Account | Email | Password |
|---|---|---|
| Primary couple | shrek@swamp.wed | `password123` |
| Second partner | fiona@swamp.wed | `password123` |

> The demo runs on the same Vercel + PostgreSQL stack described in the self-hosting guide. What you see is what you get when you deploy your own instance.

---

## What it does

**Guest & RSVP management**
- Organize guests into households, tag them by relationship or group, and track attendance likelihood before invitations go out
- Create multiple events (ceremony, rehearsal dinner, after-party) and invite different guest subsets to each
- Collect RSVPs with custom questions — dietary restrictions, song requests, or anything else you need
- Filter, sort, and search your guest list; switch between card and table views

**Vendor management**
- Track vendors with quotes (flat fee or per-guest), files, and notes in one place
- Preview PDFs and images inline without leaving the app

**Wedding website**
- Generate a custom website with a unique URL for your guests
- Password-protect it, toggle RSVP collection on/off, and upload a cover photo

**Etta — AI wedding assistant**
- Built-in AI agent with a dual-persona chat interface
- Helps couples think through planning decisions, draft communications, and get unstuck

**Multi-user support**
- Invite a partner, coordinator, or family member to co-manage the wedding
- Org-scoped permissions keep each couple's data separate

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 + React 19 (App Router, Server Components) |
| Language | TypeScript (strict mode) |
| API | tRPC v11 |
| Database | PostgreSQL via Prisma v7 |
| Auth | Better Auth (self-hosted, open source) |
| AI | Claude (Anthropic) via Etta agent |
| Styling | Tailwind CSS + shadcn/ui |
| Validation | Zod v4 |
| Storage | Vercel Blob (optional) |
| Observability | OpenTelemetry |

---

## Getting started

### Prerequisites

- Node.js v22 or newer
- PostgreSQL (or a [Supabase](https://supabase.com/) project)
- An [Anthropic API key](https://console.anthropic.com/) (optional — only needed for Etta)

### 1. Clone and install

```bash
git clone https://github.com/dccakes/SCV.git
cd oswp
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Required variables:

```bash
# Required database and authentication settings
DATABASE_URL="postgresql://oswp_user:oswp_password@localhost:5433/oswp_db"
BETTER_AUTH_SECRET="replace-with-a-random-secret" # openssl rand -base64 32
```

`DIRECT_URL` is optional. The application database client uses it when set; Prisma migrations use
`DATABASE_URL`. For an external database, replace the example connection string with that provider's
URL. The Compose PostgreSQL service maps container port `5432` to host port `5433` by default.

Optional settings are documented in [`.env.example`](.env.example): S3 and Vercel Blob storage,
GitHub and Google OAuth, Resend email, Etta, Telegram, cron protection, PostHog, and OpenTelemetry.
`RESEND_API_KEY` is needed for OTP login, password resets, and email verification. Etta and the other
integrations remain optional when their credentials are unset.
Set `ALLOW_SIGNUPS=false` to prevent new accounts while allowing existing users to sign in.
`SKIP_ENV_VALIDATION=true` is for builds or CI jobs that intentionally skip schema validation; do
not use it to bypass runtime configuration errors.

### Application URL configuration

Public links and metadata use this precedence:

1. `NEXT_PUBLIC_APP_URL`, when set.
2. `https://` plus `VERCEL_BRANCH_URL`, when the explicit URL is unset.
3. `http://localhost:3000` as the local fallback.

Better Auth's server base URL uses `BETTER_AUTH_URL` first, then the resolved
`NEXT_PUBLIC_APP_URL`, then `http://localhost:$PORT` (`PORT` defaults to `3000`). `VERCEL_URL` does
not become the canonical public URL; it is added as a Better Auth trusted origin. Both Vercel
hostname variables are supplied without a scheme.

`PORT` sets the application's listening port when running it directly on the host. The Compose
application listens on internal port `3000`; set `APP_PORT` to change only the host-side port
mapping.

Set `NEXT_PUBLIC_APP_URL` to the public origin for production. Next.js embeds this value at build
time, so Docker deployments must set it before building the application image.

### Set up the database

Apply checked-in Prisma migrations before starting an application version that needs them:

```bash
npm run db:migrate:deploy
```

This command uses `DATABASE_URL`. Do not use `prisma db push` for a deployed schema change.
Optionally seed sample data with `npx prisma db seed`.

### Docker Compose

Copy `.env.example` to `.env` and set `BETTER_AUTH_SECRET` before starting the application. Compose
reads `.env` for its PostgreSQL and port settings. Its profiles are:

```bash
docker compose up -d                         # PostgreSQL only
docker compose --profile prod up -d --build  # Application and PostgreSQL
docker compose --profile admin up -d         # pgAdmin and PostgreSQL
```

PostgreSQL listens on port `5432` inside Compose and maps to host port `5433` by default. A host-run
application or the migration command uses `localhost:5433`; the application container connects to
`postgres:5432`. The Compose app listens on container port `3000` and is exposed on host port `3000`
by default (`APP_PORT` changes only the host-side port). pgAdmin is exposed on `5050`
(`PGADMIN_PORT` changes that host port). The Compose-only
overrides `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `APP_PORT`,
`PGADMIN_EMAIL`, `PGADMIN_PASSWORD`, and `PGADMIN_PORT` are listed in `.env.example`; they are not
application variables from `src/env.js`.

For a first Compose deployment, start PostgreSQL, run migrations from the repository environment,
then start the application:

```bash
docker compose up -d
npm run db:migrate:deploy
docker compose --profile prod up -d --build
```

`NEXT_PUBLIC_APP_URL`, `VERCEL_BRANCH_URL`, browser analytics settings, and optional PostHog
source-map credentials are passed to the Docker build. Compose forwards the supported optional
runtime application settings in `.env.example` to the container; its database connection remains
`postgres:5432` unless `DIRECT_URL` is explicitly set.

### Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Self-hosting

OSWP is built to run anywhere. Three paths are supported:

| Path | Best for |
|---|---|
| **Vercel + Supabase** | Easiest setup, free tier, zero infrastructure |
| **Docker Compose** | VPS or homelab |
| **Fly.io** | Managed infrastructure, one-command deploys |

→ **[Full self-hosting guide](docs/self-hosting.md)** — environment variables, reverse proxy setup, security checklist, and troubleshooting.

### Quick deploy to Vercel

1. Fork this repo
2. Import at [vercel.com/new](https://vercel.com/new)
3. Add your environment variables (see [docs/self-hosting.md](docs/self-hosting.md) for the full reference)
4. Deploy

Vercel runs `npm install`, generates the Prisma client, and builds automatically.

---

## Development commands

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run test:unit` | Run unit tests (Jest) |
| `npm run lint` | Biome lint check |
| `npm run lint:fix` | Fix auto-fixable lint errors |
| `npm run format` | Check formatting with Biome |
| `npm run format:fix` | Apply Biome formatting |
| `npm run check` | Run Biome lint and formatting checks |
| `npm run db:migrate:deploy` | Apply checked-in migrations |
| `npm run db:studio` | Open the Prisma database GUI |

---

## Project structure

```
server/
├── domains/          # Business entities (Event, Guest, Household, etc.)
│   └── event/
│       ├── event.repository.ts   # Database access
│       ├── event.service.ts      # Business logic
│       ├── event.validator.ts    # Zod schemas
│       ├── event.types.ts        # Domain types
│       └── event.router.ts       # tRPC router (thin)
├── application/      # Cross-domain orchestration
└── infrastructure/   # Database, email, storage

app/                  # Next.js App Router pages
components/           # React components
tests/
└── unit/             # Jest unit tests
```

See `CLAUDE.md` for architecture guidelines and the domain migration plan.

---

## Database schema

Core models:

- **User** — accounts and auth
- **Wedding** — the couple's wedding record (org-scoped)
- **Event** — ceremony, reception, and other events
- **Household** — guest group at a shared address
- **Guest** — individual guests
- **Invitation** — guest ↔ event link with RSVP status
- **Question / Answer** — custom RSVP questions and responses
- **Vendor** — vendor contacts, quotes, and files
- **Website** — wedding website configuration

Full schema in `prisma/schema.prisma`.

---

## Community

Questions, ideas, and show-and-tells live in [GitHub Discussions](https://github.com/dccakes/SCV/discussions):

- **[Q&A](https://github.com/dccakes/SCV/discussions/categories/q-a)** — stuck on setup or a feature? Ask here.
- **[Ideas](https://github.com/dccakes/SCV/discussions/categories/ideas)** — propose features before opening a PR.
- **[Show and Tell](https://github.com/dccakes/SCV/discussions/categories/show-and-tell)** — share your OSWP deployment.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to get set up and submit your first PR. All contributions — bug reports, feature proposals, and pull requests — are welcome.

---

## Troubleshooting

**Prisma client not found**
```bash
npx prisma generate
```

**Database connection error**
- Verify `DATABASE_URL` is correct
- For Supabase: use the "Connection Pooling" URL for `DATABASE_URL`

**Port 3000 in use**
```bash
lsof -ti:3000 | xargs kill -9
# or
PORT=3001 npm run dev
```

**TypeScript errors after pulling changes**
```bash
rm -rf .next node_modules package-lock.json
npm install
npx prisma generate
npm run build
```

---

## License

[PolyForm Noncommercial License](LICENSE) — free for personal use, open to review and contribution.
