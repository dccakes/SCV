# Agent Instructions

`CLAUDE.md` is the single source of truth for how to work in this repository (TDD, layering,
forms, TypeScript and styling rules). Read it before changing code. It applies to every coding
agent, not only Claude.

The short version for architecture:

- Business logic goes in `src/server/domains/<name>/*.service.ts`, database access in
  `*.repository.ts`, cross-domain orchestration in `src/server/application/<use-case>/`.
- Services throw errors from `~/server/shared/domain-error` (`NotFoundError`, `ValidationError`,
  ...), never `TRPCError`. The API layer maps them to tRPC codes.
- `npm run lint` enforces these boundaries with dependency-cruiser. When it fails, the rule's
  message says where the code belongs. Fix the code; never add entries to
  `.dependency-cruiser-known-violations.json`.
- Rules and the baseline workflow: `docs/api/architecture-boundaries.md`.
