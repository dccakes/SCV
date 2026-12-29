# The Open Source Wedding Project (OSWP)

## Overview

OSWP is an AI-native, self-hostable wedding planning platform. It handles guest management, RSVP collection, vendor tracking, and your wedding website — with Etta, an AI wedding assistant built in. You own your data, your schema, and your deployment.

---

## Quick Links

| Resource | Description |
|----------|-------------|
| [Self-Hosting Guide](./self-hosting.md) | Deploy to Vercel, Docker, or Fly.io |
| [Architecture Overview](./api/architecture.md) | System architecture and design patterns |
| [Architecture Boundaries](./api/architecture-boundaries.md) | Enforced layer rules and the violations baseline |
| [Domain Guide](./api/domains/README.md) | Business domain documentation |
| [Application Services](./api/application-services/README.md) | Cross-domain orchestration services |
| [Database Schema](./code/database/schema.md) | Prisma schema documentation |

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15 + React 19 (App Router, Server Components), TypeScript |
| **API** | tRPC v11, Zod validation |
| **Database** | PostgreSQL, Prisma ORM |
| **Authentication** | Better Auth (self-hosted, open source) |
| **AI** | Claude (Anthropic) via Etta — AI wedding assistant |
| **Styling** | Tailwind CSS, shadcn/ui |
| **Testing** | Jest, React Testing Library |

---

## Architecture Overview

```mermaid
graph TB
    subgraph "Frontend Layer"
        APP[Next.js App Router]
        COMP[React Components]
    end

    subgraph "API Layer"
        TRPC[tRPC Router]
    end

    subgraph "Application Layer"
        DASH[Dashboard Service]
        RSVP[RSVP Submission Service]
        HM[Household Management Service]
    end

    subgraph "Domain Layer"
        USER[User]
        WEBSITE[Website]
        EVENT[Event]
        GUEST[Guest]
        HOUSEHOLD[Household]
        INVITATION[Invitation]
        QUESTION[Question]
        GIFT[Gift]
    end

    subgraph "Infrastructure Layer"
        DB[(PostgreSQL)]
        AUTH[Better Auth]
    end

    APP --> TRPC
    COMP --> APP
    TRPC --> DASH
    TRPC --> RSVP
    TRPC --> HM
    TRPC --> USER
    TRPC --> WEBSITE
    TRPC --> EVENT
    TRPC --> GUEST
    TRPC --> HOUSEHOLD
    TRPC --> INVITATION
    TRPC --> QUESTION
    TRPC --> GIFT

    DASH --> USER
    DASH --> WEBSITE
    DASH --> EVENT
    DASH --> GUEST
    DASH --> HOUSEHOLD
    DASH --> INVITATION
    DASH --> QUESTION

    RSVP --> HOUSEHOLD
    RSVP --> GUEST
    RSVP --> INVITATION
    RSVP --> QUESTION

    HM --> HOUSEHOLD
    HM --> GUEST
    HM --> INVITATION
    HM --> GIFT
    HM --> EVENT

    USER --> DB
    WEBSITE --> DB
    EVENT --> DB
    GUEST --> DB
    HOUSEHOLD --> DB
    INVITATION --> DB
    QUESTION --> DB
    GIFT --> DB

    USER --> AUTH
```

---

## Project Structure

```
src/
├── server/
│   ├── domains/              # Business domain modules
│   │   ├── user/
│   │   ├── website/
│   │   ├── event/
│   │   ├── guest/
│   │   ├── household/
│   │   ├── invitation/
│   │   ├── question/
│   │   └── gift/
│   │
│   ├── application/          # Cross-domain orchestration
│   │   ├── dashboard/
│   │   ├── rsvp-submission/
│   │   └── household-management/
│   │
│   ├── infrastructure/       # Technical services
│   │   └── database/
│   │
│   └── api/                  # tRPC setup
│       ├── root.ts
│       ├── trpc.ts
│       └── context.ts
│
├── app/                      # Next.js frontend
│   ├── dashboard/
│   ├── guest-list/
│   ├── auth/
│   └── _components/
│
└── lib/                      # Shared utilities
    ├── constants/
    ├── types/
    └── utils/
```

---

## Core Domains

| Domain | Description | Key Operations |
|--------|-------------|----------------|
| **User** | Couple account management | Profile updates |
| **Website** | Wedding website configuration | URL settings, password protection |
| **Event** | Wedding events/ceremonies | CRUD, RSVP settings |
| **Guest** | Individual guest management | CRUD, search |
| **Household** | Guest groups/addresses | CRUD, contact info |
| **Invitation** | Event invitations & RSVPs | RSVP tracking, status updates |
| **Question** | RSVP questions & responses | Event/Website questions |
| **Gift** | Gift tracking per household | Thank you tracking |

---

## Application Services

| Service | Purpose | Orchestrates |
|---------|---------|--------------|
| **Dashboard** | Aggregate overview data | All domains |
| **RSVP Submission** | Guest RSVP workflow | Household, Guest, Invitation, Question |
| **Household Management** | Complex household operations | Household, Guest, Invitation, Gift, Event |

---

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/dccakes/SCV.git

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env

# Generate Prisma client
npx prisma generate

# Push database schema
npx prisma db push

# Start development server
npm run dev
```

### Running Tests

```bash
# Run unit tests
npm run test:unit

# Run linter
npm run lint
```

---

## License

OSWP is open source under the [GNU Affero General Public License v3.0](../LICENSE), with [additional terms](../NOTICE.md) on credit and trademarks.

You can use it, change it, host it, and charge for it. In return:

- **Share your source.** If you distribute OSWP, or run a modified version for other people, offer them the source code under the AGPL.
- **Keep the credit.** Leave the "Based on OSWP by Diego Carvallo" notice in place.
- **Use your own brand.** The license doesn't cover the OSWP name or logo.

OSWP includes code from TheNot by Kenny Zhou, used under the MIT License. See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

Questions about licensing: [diego@carvallo.io](mailto:diego@carvallo.io)
