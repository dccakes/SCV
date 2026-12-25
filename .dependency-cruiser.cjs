/**
 * Architecture boundaries for OSWP.
 *
 * Every rule's `comment` is what a developer (or agent) sees when they break it, so each one says
 * what the rule protects and where the code should go instead. See docs/api/architecture-boundaries.md.
 *
 * Severity:
 *   error  a layer boundary. New violations fail `npm run lint`.
 *   warn   a design smell we are actively removing. Reported, never fails the build.
 *
 * Existing violations live in .dependency-cruiser-known-violations.json and are ignored so the
 * build stays green while we clean up. Never regenerate that file to hide a new violation; only
 * regenerate it after removing violations (see docs/api/architecture-boundaries.md).
 */

// Files allowed to talk to the database client or Prisma directly.
const PERSISTENCE = [
  '\\.repository\\.ts$',
  '^src/server/infrastructure/',
  '^src/server/db\\.ts$',
  // Composition roots: wire `db` into repositories, nothing else.
  '^src/server/(domains|application)/[^/]+/index\\.ts$',
  // tRPC context creation.
  '^src/server/api/trpc\\.ts$',
  // One-off operational scripts.
  '^src/server/scripts/',
]

const DB_CLIENT = '^src/server/(db\\.ts$|infrastructure/database/)'
const PRISMA = '^node_modules/(@prisma/client|\\.prisma)/'
const TRPC = '^node_modules/@trpc/server/'
const UI = '^src/(app|components|hooks|templates)/'

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // ── Graph health ────────────────────────────────────────────────────────────────────────────
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Runtime import cycle. Cycles between barrels and module-scope singletons cause TDZ ' +
        'errors in the bundle (see src/server/api/root.ts). Break the cycle by importing the ' +
        'concrete file instead of an index.ts barrel, or by moving shared types into *.types.ts.',
      from: {},
      to: {
        circular: true,
        viaOnly: { dependencyTypesNot: ['type-only'] },
      },
    },

    {
      name: 'composition-root-exports-no-routers',
      severity: 'error',
      comment:
        'index.ts is a composition root: it wires db → repositories → services and exports the ' +
        'services. It must not re-export or define tRPC routers, because routers import their ' +
        'service from index.ts, which creates a runtime cycle. Import routers from their ' +
        '*.router.ts file (see src/server/api/root.ts).',
      from: {
        path: [
          '^src/server/(domains|application)/index\\.ts$',
          '^src/server/(domains|application)/[^/]+/index\\.ts$',
        ],
      },
      to: { path: ['\\.router\\.ts$', '^src/server/api/'] },
    },

    // ── Shared kernel ───────────────────────────────────────────────────────────────────────────
    {
      name: 'shared-kernel-is-a-leaf',
      severity: 'error',
      comment:
        'src/server/shared holds concepts every layer uses (domain errors). It must not import ' +
        'domains, application, api, infrastructure, db, UI or any transport library, or every ' +
        'layer would inherit that dependency.',
      from: { path: '^src/server/shared/' },
      to: {
        path: [
          '^src/server/(domains|application|api|authz|infrastructure|scripts)/',
          '^src/server/db\\.ts$',
          UI,
          TRPC,
          PRISMA,
        ],
      },
    },

    // ── Infrastructure ──────────────────────────────────────────────────────────────────────────
    {
      name: 'infrastructure-is-a-leaf',
      severity: 'error',
      comment:
        'Infrastructure (database, storage, analytics, observability) must not depend on ' +
        'business code or UI. Pass what it needs in as arguments instead.',
      from: { path: '^src/server/infrastructure/' },
      to: { path: ['^src/server/(domains|application|api|authz)/', UI] },
    },
    {
      name: 'server-does-not-import-ui',
      severity: 'error',
      comment: 'Server code must not import React components, pages or hooks.',
      from: { path: '^src/server/' },
      to: { path: UI },
    },

    // ── Persistence ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'db-only-in-repositories',
      severity: 'error',
      comment:
        'Only repositories (and infrastructure / composition-root index.ts files) may use the ' +
        'database client. Add a method to the owning domain repository and call that. For a ' +
        'cross-domain transaction, have repositories accept a Prisma.TransactionClient and open ' +
        'the transaction in the application service via a repository or infrastructure helper.',
      from: { pathNot: PERSISTENCE },
      to: { path: DB_CLIENT },
    },
    {
      name: 'no-prisma-in-services-or-routers',
      severity: 'error',
      comment:
        'Services and routers must not import @prisma/client (not even `type PrismaClient` for ' +
        'injection). Depend on a repository instead. Prisma enums belong in *.types.ts.',
      from: { path: '\\.(service|router)\\.ts$' },
      to: { path: PRISMA },
    },
    {
      name: 'prisma-leaks-into-domain-model',
      severity: 'warn',
      comment:
        'Domain types/validators re-use Prisma generated types or enums, so the domain model IS ' +
        'the database schema. Prefer domain-owned types (z.enum([...]) / literal unions) and map ' +
        'in the repository.',
      from: { path: '^src/', pathNot: PERSISTENCE.concat(['\\.(service|router)\\.ts$']) },
      to: { path: PRISMA },
    },
    {
      name: 'use-infrastructure-database-entrypoint',
      severity: 'warn',
      comment:
        'Import the client from ~/server/infrastructure/database, not ~/server/db. There should be ' +
        'one way in to the database.',
      from: { pathNot: '^src/server/infrastructure/database/' },
      to: { path: '^src/server/db\\.ts$' },
    },

    // ── Routers (presentation) ──────────────────────────────────────────────────────────────────
    {
      name: 'routers-do-not-use-repositories',
      severity: 'error',
      comment:
        'Routers are thin: validate input, resolve auth, call ONE service. Move the query into a ' +
        'service method.',
      from: { path: '\\.router\\.ts$' },
      to: { path: '\\.repository\\.ts$' },
    },

    // ── Domains ─────────────────────────────────────────────────────────────────────────────────
    {
      name: 'domain-does-not-depend-on-application',
      severity: 'error',
      comment:
        'Domains sit below the application layer. Only *.router.ts may call application ' +
        'services. If a domain service needs another domain, move the orchestration into ' +
        'src/server/application/<use-case>.',
      from: { path: '^src/server/domains/', pathNot: ['\\.router\\.ts$', '/index\\.ts$'] },
      to: { path: '^src/server/(application|api)/' },
    },
    {
      name: 'domain-isolation',
      severity: 'error',
      comment:
        "A domain must not call another domain's services or repositories (or its index.ts, which " +
        'exports them). Cross-domain work belongs in src/server/application/<use-case>.',
      from: { path: '^src/server/domains/([^/]+)/' },
      to: {
        path: '^src/server/domains/[^/]+/(index|[^/]+\\.(service|repository))\\.ts$',
        pathNot: '^src/server/domains/$1/',
      },
    },
    {
      name: 'domain-model-coupling',
      severity: 'warn',
      comment:
        "A domain imports another domain's types/validators. Usually means the two belong to one " +
        'aggregate or bounded context, or the shared concept should move to a shared kernel.',
      from: { path: '^src/server/domains/([^/]+)/' },
      to: {
        path: '^src/server/domains/[^/]+/',
        pathNot: [
          '^src/server/domains/$1/',
          '^src/server/domains/[^/]+/(index|[^/]+\\.(service|repository))\\.ts$',
        ],
      },
    },
    {
      name: 'domain-does-not-throw-transport-errors',
      severity: 'error',
      comment:
        'Domain and application code must not depend on tRPC. Throw NotFoundError, ' +
        'ForbiddenError, ValidationError, ConflictError or PreconditionFailedError from ' +
        '~/server/shared/domain-error (or a subclass). The tRPC layer translates them in one ' +
        'place: src/server/api/domain-error.ts.',
      from: {
        path: '^src/server/(domains|application)/',
        pathNot: ['\\.router\\.ts$', '/index\\.ts$'],
      },
      to: { path: TRPC },
    },

    // ── Application ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'application-does-not-depend-on-api',
      severity: 'error',
      comment:
        'Application services must not import tRPC wiring. Only *.router.ts and index.ts may.',
      from: { path: '^src/server/application/', pathNot: ['\\.router\\.ts$', '/index\\.ts$'] },
      to: { path: '^src/server/api/' },
    },

    // ── UI ──────────────────────────────────────────────────────────────────────────────────────
    {
      name: 'ui-does-not-use-server-internals',
      severity: 'error',
      comment:
        'Client-side code (components, hooks, templates) may import server validators, types and ' +
        'pure rules (*.rules.ts) but never services, repositories, routers or infrastructure at ' +
        'runtime. Fetch data through tRPC or load it in a server component under src/app.',
      from: { path: '^src/(components|hooks|templates)/' },
      to: {
        path:
          '^src/server/(infrastructure/|db\\.ts$|api/|application/|authz/|' +
          'domains/[^/]+/(index|[^/]+\\.(service|repository|router))\\.ts$)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'app-does-not-use-repositories',
      severity: 'error',
      comment:
        'Pages and route handlers call services or application services, never repositories.',
      from: { path: '^src/app/' },
      to: { path: '\\.repository\\.ts$' },
    },

    // ── lib/ ────────────────────────────────────────────────────────────────────────────────────
    {
      name: 'lib-is-not-a-feature-layer',
      severity: 'warn',
      comment:
        'src/lib is for framework-agnostic helpers. Code that calls domain or application ' +
        'services is a feature (e.g. Etta) and belongs under src/server.',
      from: { path: '^src/lib/' },
      to: { path: '^src/server/(domains|application)/' },
    },

    // ── Hygiene ─────────────────────────────────────────────────────────────────────────────────
    {
      name: 'src-does-not-import-tests',
      severity: 'error',
      comment: 'Production code must not import from tests/.',
      from: { path: '^src/' },
      to: { path: '^tests/' },
    },
  ],

  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['__mocks__', '\\.test\\.tsx?$', '^src/.*\\.d\\.ts$'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
}
