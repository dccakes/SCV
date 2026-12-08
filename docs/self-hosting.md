# Self-Hosting OSWP

OSWP is designed to be self-hosted. You own your data, your schema, and your deployment — no SaaS vendor in between you and your guest list.

This guide covers two deployment options:

1. [Vercel + PostgreSQL](#vercel--postgresql) — managed application hosting
2. [Docker Compose](#docker-compose) — self-hosted servers, VPS, and homelabs

---

## Requirements

- **PostgreSQL 16** — database. OSWP uses the `vector` extension for Etta's memory features, so use a PostgreSQL installation with pgvector support.
- **Node.js 22 or later** — required for local development and for running database migrations from a project checkout. The Docker production image includes its own Node.js runtime.
- **An Anthropic API key or Vercel AI Gateway key** — optional, for Etta AI features.

---

## Vercel + PostgreSQL

Best for: deployments where you want Vercel to manage application hosting.

You can use a managed PostgreSQL provider such as Supabase, provided it supports PostgreSQL 16 and the required pgvector extension.

### 1. Fork the repository

Fork [dccakes/SCV](https://github.com/dccakes/SCV) to your GitHub account.

### 2. Create a PostgreSQL database

Create a PostgreSQL 16 database with pgvector support.

Copy its connection string. For Supabase, use the direct connection string or session-mode pooler connection string for `DATABASE_URL`. Do not use transaction-mode pooling for migrations.

### 3. Deploy to Vercel

1. Go to [Vercel](https://vercel.com/new) and import your fork.
2. Configure the following environment variables in the Vercel project settings:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | PostgreSQL connection string |
   | `BETTER_AUTH_SECRET` | A randomly generated secret |
   | `NEXT_PUBLIC_APP_URL` | Your application's public URL, such as `https://your-app.vercel.app` |

   Generate a secret with:

   ```bash
   openssl rand -base64 32
   ```

3. Deploy the project.

Vercel installs dependencies, generates the Prisma client, and builds the Next.js application. The Vercel configuration also defines scheduled cron jobs for application maintenance.

**Important:** A Vercel deployment does not automatically apply database migrations. Apply them separately as described below.

### 4. Apply database migrations

Run migrations from a local checkout of the same version of the repository that you deployed. The checkout must have Node.js 22 or later and its dependencies installed.

```bash
npm ci
DATABASE_URL="your-postgresql-connection-string" npm run db:migrate:deploy
```

This applies the checked-in migrations in `prisma/migrations`. Keep the database connection string available to the migration command; do not commit it to the repository.

For Supabase, use a direct connection or session-mode pooler URL that supports migrations.

### Optional: Enable file uploads

Create and link a [Vercel Blob store](https://vercel.com/docs/storage/vercel-blob) to your Vercel project. Vercel provides `BLOB_READ_WRITE_TOKEN` to the application.

### Optional: Enable Etta AI

Configure one of the supported AI provider options:

```bash
AI_GATEWAY_API_KEY="your-vercel-ai-gateway-key"
ETTA_MODEL="anthropic/claude-haiku-4.5"
```

Alternatively, configure a direct Anthropic API key:

```bash
ANTHROPIC_API_KEY="your-anthropic-api-key"
```

Etta's guest concierge tokens also require a `JWT_SECRET`. Generate one with:

```bash
openssl rand -base64 32
```

For Etta's memory embeddings, configure `OPENAI_API_KEY`.

---

## Docker Compose

Best for: self-hosted servers, VPS providers, and homelabs.

The Compose configuration provides PostgreSQL, the application, and optional pgAdmin services.

### 1. Clone the repository

```bash
git clone https://github.com/dccakes/SCV.git
cd SCV
```

### 2. Configure the environment

```bash
cp .env.example .env
```

Edit `.env` and configure at least:

```bash
DATABASE_URL="postgresql://oswp_user:your-strong-password@localhost:5433/oswp_db"
POSTGRES_USER="oswp_user"
POSTGRES_PASSWORD="your-strong-password"
POSTGRES_DB="oswp_db"
BETTER_AUTH_SECRET="your-generated-secret"
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
```

Generate the authentication secret with:

```bash
openssl rand -base64 32
```

The `DATABASE_URL` in `.env` is the connection string used by commands running on the host, including database migrations. The default Compose database port is `5433`.

The application container uses a separate connection string constructed by Compose. It connects to the PostgreSQL service at `postgres:5432` using `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`. Do not change the host in the application container's connection string to `localhost`.

Set a strong, unique PostgreSQL password before starting the stack. The default credentials in the Compose file are intended only for initial configuration.

### 3. Start PostgreSQL

```bash
docker compose up -d postgres
```

Wait for the database health check to pass before continuing.

### 4. Apply database migrations

Migrations run from the project checkout, not from the production application container. The production image is a minimal Next.js standalone image and does not include the Prisma CLI.

Install the project dependencies and run the migration command from the host:

```bash
npm ci
npm run db:migrate:deploy
```

The command reads `DATABASE_URL` from `.env` and applies the checked-in migrations.

The host needs Node.js 22 or later for this step. If Node.js is not installed on the server, run the migration from another machine with Node.js 22 or later that can connect to the PostgreSQL host and port.

### 5. Start the application

Build and start the production application:

```bash
docker compose --profile prod up -d --build
```

The application listens on port `3000` inside the container. By default, Compose publishes it on host port `3000`.

The Compose profiles control which services are started:

| Command | Services |
|---|---|
| `docker compose up -d` | PostgreSQL |
| `docker compose --profile prod up -d` | PostgreSQL and application |
| `docker compose --profile admin up -d` | PostgreSQL and pgAdmin |
| `docker compose --profile prod --profile admin up -d` | All services |

To access pgAdmin, configure `PGADMIN_EMAIL` and `PGADMIN_PASSWORD` in `.env` before starting the `admin` profile. Do not leave the default credentials in place on a production server.

### 6. Configure HTTPS and a reverse proxy

For production, put the application behind a reverse proxy that terminates HTTPS. Configure the proxy to forward requests to the application on port `3000`.

**Caddy example:**

```text
yourdomain.com {
    reverse_proxy localhost:3000
}
```

**nginx example:**

```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Configure your DNS records and TLS certificates for your domain. Set `NEXT_PUBLIC_APP_URL` to the exact public HTTPS URL.

### Updating a Docker deployment

Pull the latest code, install dependencies, apply any new migrations, and rebuild the application:

```bash
git pull origin main
npm ci
npm run db:migrate:deploy
docker compose --profile prod up -d --build
```

Back up the database before applying updates, especially when upgrading across releases with schema changes.

---

## Environment Variable Reference

The full list of variables and their defaults is maintained in [`.env.example`](../.env.example). The following table summarizes the main configuration groups.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Used by Prisma migrations. |
| `DIRECT_URL` | No | Optional separate database URL for application database access. The migration configuration uses `DATABASE_URL`. |
| `BETTER_AUTH_SECRET` | Yes | Secret used by Better Auth. Generate with `openssl rand -base64 32`. |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical public application URL. Used for links and authentication redirects. |
| `VERCEL_BRANCH_URL` / `VERCEL_URL` | No | Optional Vercel hostnames used for public URL and trusted-origin configuration. |
| `BETTER_AUTH_URL` | No | Server-side Better Auth URL. Defaults based on the application URL. |
| `ALLOW_SIGNUPS` | No | Set to `false` to prevent new account creation. Defaults to `true`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | No | GitHub OAuth configuration. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | Google OAuth configuration. |
| `RESEND_API_KEY` | No | Resend API key for OTP login, password resets, and verification emails. |
| `EMAIL_FROM` | No | Verified sender address for Resend. |
| `BLOB_READ_WRITE_TOKEN` | No | Vercel Blob credentials for vendor file uploads. |
| `AWS_S3_BUCKET_NAME` | No | S3 bucket for cover photo uploads. |
| `AWS_S3_REGION` | No | AWS region for the S3 bucket. |
| `AWS_S3_ACCESS_KEY_ID` / `AWS_S3_SECRET_ACCESS_KEY` | No | S3 credentials. |
| `AI_GATEWAY_API_KEY` | No | Vercel AI Gateway key for Etta. |
| `ANTHROPIC_API_KEY` | No | Direct Anthropic API key for Etta. |
| `OPENAI_API_KEY` | No | OpenAI API key for Etta memory embeddings. |
| `JWT_SECRET` | No | Secret for guest concierge tokens when that feature is enabled. |
| `ETTA_MODEL` | No | Etta model identifier. Defaults to `anthropic/claude-haiku-4.5`. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` | No | Telegram bot integration. |
| `TELEGRAM_WEBHOOK_SECRET` | No | Secret used to validate Telegram webhook requests. |
| `TELEGRAM_DEBOUNCE_MS` | No | Optional Telegram message debounce interval, in milliseconds. |
| `TELEGRAM_SESSION_GAP_MS` | No | Optional Telegram session inactivity interval, in milliseconds. |
| `TELEGRAM_SESSION_MAX_MESSAGES` | No | Maximum messages included in a Telegram session. |
| `TELEGRAM_SESSION_MAX_CHARS` | No | Maximum characters included in a Telegram session. |
| `CRON_SECRET` | No | Bearer secret for protected cron endpoints. |
| `POSTHOG_KEY` / `POSTHOG_HOST` | No | Server-side PostHog analytics and telemetry. |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` / `NEXT_PUBLIC_POSTHOG_HOST` | No | Client-side PostHog analytics. |
| `NEXT_PUBLIC_OTEL_SAMPLE_RATE` | No | Client telemetry sampling rate, from `0` to `1`. |
| `OTEL_TRACES_SAMPLER` / `OTEL_TRACES_SAMPLER_ARG` | No | OpenTelemetry trace sampling configuration. |
| `PORT` | No | Port for running the application directly on the host. Compose uses `APP_PORT` for its published host port. |
| `SKIP_ENV_VALIDATION` | No | Optional setting to skip environment validation during builds or CI. |
| `POSTHOG_PERSONAL_API_KEY` / `POSTHOG_PROJECT_ID` | No | Optional build-time PostHog source-map upload configuration. |

### Docker Compose variables

These variables configure the Compose services rather than application features:

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_USER` | `oswp_user` | PostgreSQL username. |
| `POSTGRES_PASSWORD` | `oswp_password` | PostgreSQL password. Set a strong value. |
| `POSTGRES_DB` | `oswp_db` | PostgreSQL database name. |
| `POSTGRES_PORT` | `5433` | Host port published for PostgreSQL. |
| `APP_PORT` | `3000` | Host port published for the application. |
| `PGADMIN_EMAIL` | `admin@example.com` | pgAdmin login email. |
| `PGADMIN_PASSWORD` | `admin` | pgAdmin login password. Set a strong value. |
| `PGADMIN_PORT` | `5050` | Host port published for pgAdmin. |

---

## Troubleshooting

**Prisma client or generated client errors**

Install dependencies and regenerate the Prisma client:

```bash
npm ci
npx prisma generate
```

**Database connection errors**

- Verify that PostgreSQL is running and accepting connections.
- Check the username, password, database name, hostname, and port in `DATABASE_URL`.
- For host-side Docker commands, the default database address is `localhost:5433`.
- From the Compose application container, the database hostname is `postgres` and the port is `5432`.
- For Supabase, ensure the selected connection string supports the operation being performed. Migrations should not use transaction-mode pooling.

**Migration errors**

Confirm that `DATABASE_URL` points to the intended database and that the database user has permission to create and alter schema objects. Run migrations from a project checkout with dependencies installed:

```bash
npm run db:migrate:deploy
```

Do not use `prisma db push` as a substitute for applying the checked-in production migrations.

**Authentication sessions do not persist**

`BETTER_AUTH_SECRET` must remain consistent across restarts and deployments. Changing it invalidates existing sessions.

**Incorrect application URL or authentication redirects**

Set `NEXT_PUBLIC_APP_URL` to the exact public URL users visit, including the scheme (`https://`) and hostname. Configure `BETTER_AUTH_URL` only when you need a separate server-side authentication URL.

**Port 3000 is already in use**

Change the published host port in `.env`:

```bash
APP_PORT=3001
```

The application will still listen on port `3000` inside the container.

**Build or dependency errors after updating**

From the project checkout, reinstall dependencies and rebuild:

```bash
npm ci
npx prisma generate
npm run build
```

---

## Security Checklist for Production

- [ ] `BETTER_AUTH_SECRET` is a randomly generated secret, not a placeholder.
- [ ] `JWT_SECRET` is set if Etta guest concierge tokens are enabled.
- [ ] PostgreSQL credentials are unique and strong; default Compose credentials have been replaced.
- [ ] The database user has only the permissions required by the application.
- [ ] `NEXT_PUBLIC_APP_URL` is set to the actual public HTTPS URL.
- [ ] HTTPS is enforced through Vercel or a properly configured reverse proxy.
- [ ] `.env` is excluded from version control and secrets are never committed.
- [ ] Database backups are configured and periodically tested.
- [ ] pgAdmin is disabled or protected when it is not needed.
- [ ] `CRON_SECRET` is configured when protecting cron endpoints with a shared secret.

---

## Getting Help

- [GitHub Issues](https://github.com/dccakes/SCV/issues) — bug reports and technical questions.
- [GitHub Discussions](https://github.com/dccakes/SCV/discussions) — setup help, ideas, and general discussion.
