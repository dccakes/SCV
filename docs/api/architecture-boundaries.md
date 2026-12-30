# Architecture Boundaries

The layering in [architecture.md](./architecture.md) is enforced by
[dependency-cruiser](https://github.com/sverweij/dependency-cruiser). The rules live in
[`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs) and run as part of `npm run lint`, in the
pre-commit hook and in CI.

## Dependency direction

```
app/ (pages, route handlers)        components/ hooks/ templates/
        │                                    │  (validators, types, *.rules.ts only)
        ▼                                    ▼
*.router.ts  ──────────────►  application/<use-case>  (cross-domain orchestration)
        │                              │  (may call domain services AND repositories)
        ▼                              ▼
domains/<d>/*.service.ts  ───►  domains/<d>/*.repository.ts  ───►  infrastructure/
        │                                                           (db, storage, analytics)
        ▼
domains/<d>/*.types.ts, *.validator.ts, *.rules.ts  (pure, no I/O)
```

Arrows point the only way imports may go. Nothing points up, and a domain never reaches sideways
into another domain's services or repositories.

`index.ts` in each domain and application folder is a **composition root**: it constructs
repositories with `db` and exports ready-to-use services. Code inside the same domain imports
concrete files (`~/server/domains/gift/gift.service`), never its own `index.ts`. Routers import their
service from `index.ts`, so `index.ts` must never re-export or define a router; `root.ts` imports
routers from their `*.router.ts` files.

## Rules

`error` rules fail the build for any new violation. `warn` rules mark debt we are removing and never
fail the build.

| Rule | Severity | What it protects |
|---|---|---|
| `no-circular` | error | No runtime import cycles (they cause TDZ crashes in the bundle) |
| `composition-root-exports-no-routers` | error | `index.ts` wires services only; it never re-exports or defines a router |
| `infrastructure-is-a-leaf` | error | Infrastructure never imports business code or UI |
| `server-does-not-import-ui` | error | `src/server` never imports `app`, `components`, `hooks`, `templates` |
| `db-only-in-repositories` | error | Only repositories, infrastructure and composition roots touch `db` |
| `no-prisma-in-services-or-routers` | error | Services and routers never import `@prisma/client` |
| `routers-do-not-use-repositories` | error | Routers call services, not repositories |
| `domain-does-not-depend-on-application` | error | Only routers may call application services |
| `domain-isolation` | error | A domain never calls another domain's services or repositories |
| `application-does-not-depend-on-api` | error | Application services don't import tRPC wiring |
| `ui-does-not-use-server-internals` | error | Client code imports only validators, types and pure rules from `src/server` |
| `app-does-not-use-repositories` | error | Pages and route handlers call services |
| `src-does-not-import-tests` | error | Production code never imports `tests/` |
| `domain-does-not-throw-transport-errors` | error | Domain and application code throw domain errors, never `TRPCError` |
| `shared-kernel-is-a-leaf` | error | `src/server/shared` imports nothing from the app or from tRPC/Prisma |
| `prisma-leaks-into-domain-model` | warn | Domain types and validators own their types instead of re-using Prisma's |
| `use-infrastructure-database-entrypoint` | warn | One way in to the database: `~/server/infrastructure/database` |
| `domain-model-coupling` | warn | Cross-domain type imports, usually a sign of a wrong boundary |
| `lib-is-not-a-feature-layer` | warn | `src/lib` holds helpers; features such as Etta belong in `src/server` |

Each rule's message says where the code should go instead. Read it before changing anything.

## Commands

```bash
npm run lint                # Biome + architecture rules (new violations only)
npm run lint:arch           # Architecture rules only
npm run lint:arch:report    # Every violation, including baselined ones, with explanations
npm run lint:arch:baseline  # Regenerate the baseline after FIXING violations
npm run lint:arch:ratchet   # Check the baseline is current (CI also checks it did not grow)
```

## The baseline

Violations that existed when the rules were introduced are listed in
`.dependency-cruiser-known-violations.json` and ignored by `npm run lint`, so the build stays green
while the code is cleaned up.

The baseline may only shrink:

- **You fixed a violation:** run `npm run lint:arch:baseline` and commit the smaller file. CI fails
  until you do, so the fix cannot silently regress.
- **You hit a new violation:** fix the code. CI fails any pull request whose baseline contains an
  entry the base branch's baseline did not. Regenerating the baseline to hide a violation does not
  pass review.
- **You believe a rule is wrong:** change the rule in `.dependency-cruiser.cjs` in its own pull
  request and explain why, rather than working around it.

## Domain errors

Services throw errors from `~/server/shared/domain-error`, never `TRPCError`:

| Throw | When | Client sees |
|---|---|---|
| `NotFoundError` | The thing does not exist, or the caller may not know it exists | `NOT_FOUND` |
| `ForbiddenError` | The caller is known but not allowed to do this | `FORBIDDEN` |
| `ValidationError` | The request breaks a business rule about its own data | `BAD_REQUEST` |
| `ConflictError` | The request clashes with current state (duplicates, concurrent edits) | `CONFLICT` |
| `PreconditionFailedError` | The system is not in a state that allows this yet | `PRECONDITION_FAILED` |

Extend one for a domain-specific case (`class SeatAlreadyTakenError extends ConflictError`). The
message is shown to the user; put technical detail in `cause`.

Every procedure translates them in one place: a middleware in `src/server/api/trpc.ts` calls
`toTRPCError` from `src/server/api/domain-error.ts`. Routers do not need try/catch.

**Migrating an existing service:** 25 files still throw `TRPCError` (baselined). When you convert
one, check its callers that run outside tRPC: a few pages and application services catch
`TRPCError` by code (`grep -rn "instanceof TRPCError" src`), and Etta's agent treats non-`TRPCError`
errors as server failures. Update those to check `DomainError` in the same change, then run
`npm run lint:arch:baseline`.

## Transactions

An application service that must save through several repositories atomically uses
`runInTransaction` from `~/server/infrastructure/transaction`. Its `index.ts` passes the function
in, so the service imports only the type and never touches Prisma:

```typescript
export class SelfFillRegistrationService {
  constructor(private runInTransaction: RunInTransaction, ...) {}

  async registerGuest(...) {
    return this.runInTransaction(async (tx) => {
      const householdRepo = new HouseholdRepository(tx)
      const guestRepo = new GuestRepository(tx)
      ...
    })
  }
}
```

- **Build repositories from `tx` inside the callback.** A repository the service already holds uses
  the regular connection, so its writes survive a rollback.
- **Treat `tx` as opaque.** Pass it on; never call `tx.guest.findMany(...)` in a service. Lint cannot
  catch this, so reviewers should. Add a repository method instead.
- **Isolation level and timeouts** go in the second argument:
  `runInTransaction(work, { isolationLevel: 'RepeatableRead' })`.
- **Unique constraints:** the repository checks `isUniqueConstraintError` from
  `~/server/infrastructure/prisma-errors` and throws a `ConflictError`. If the write can break
  several constraints, name the column (`isUniqueConstraintError(error, 'email')`) so the message is
  right. Services should not look at Prisma error codes; `website-management` still does.

Three domain services still suppress the Prisma rule (`checklist-seeding`, `communication-log`,
`event`). They do cross-domain work and belong in the application layer; this helper is not the fix.
