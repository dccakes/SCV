import { withPostHogConfig } from '@posthog/nextjs-config'
import createNextIntlPlugin from 'next-intl/plugin'

/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
 * useful for Docker builds.
 */
// biome-ignore lint/style/noRestrictedImports: Next.js config requires relative import
await import('./src/env.js')

// biome-ignore lint/style/noRestrictedImports: Next.js config requires relative import
import { buildPostHogSourcemapConfig } from './src/posthog-sourcemaps.js'
// biome-ignore lint/style/noRestrictedImports: Next.js config requires relative import
import { buildPinterestEmbedHeaders, buildSecurityHeaders } from './src/security-headers.js'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

/** @type {import("next").NextConfig} */
const config = {
  // Enable standalone output for Docker deployments
  output: 'standalone',
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  // With experimental.agentUpgrade below: stops `next dev` writing its own block into AGENTS.md.
  // AGENTS.md is our hand-maintained agent guide (CLAUDE.md imports it).
  agentRules: false,
  typescript: {
    // Still type check during builds
    ignoreBuildErrors: false,
  },
  experimental: {
    agentUpgrade: false,
    optimizePackageImports: ['date-fns', 'lucide-react', 'react-icons'],
    // Renders <meta name="traceparent"> so the browser's document load span
    // joins the server render trace (see src/lib/observability/browser-tracing.ts).
    clientTraceMetadata: ['traceparent', 'tracestate'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.swamp.wed',
      },
      {
        protocol: 'https',
        hostname: '*.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: buildSecurityHeaders({ isDev: process.env.NODE_ENV !== 'production' }),
      },
      // Must come last: a later match replaces the same header from an earlier one.
      {
        source: '/embed/pinterest-board.html',
        headers: buildPinterestEmbedHeaders(),
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/oswp-pHsc1/static/:path*',
        destination: 'https://us-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/oswp-pHsc1/array/:path*',
        destination: 'https://us-assets.i.posthog.com/array/:path*',
      },
      {
        source: '/oswp-pHsc1/:path*',
        destination: 'https://us.i.posthog.com/:path*',
      },
    ]
  },
  skipTrailingSlashRedirect: true,
  env: {
    // Resolve app URL: explicit env var → Vercel branch URL → localhost fallback
    NEXT_PUBLIC_APP_URL:
      process.env.NEXT_PUBLIC_APP_URL ??
      (process.env.VERCEL_BRANCH_URL
        ? `https://${process.env.VERCEL_BRANCH_URL}`
        : 'http://localhost:3000'),
    // Browser telemetry resource attributes (PostHog logs and traces).
    // Empty when unknown (local, Docker); instrumentation-client.ts falls back where it needs a value.
    NEXT_PUBLIC_APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
    NEXT_PUBLIC_DEPLOYMENT_ENVIRONMENT: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  },
}

// Opt-in PostHog error tracking source map upload (see src/posthog-sourcemaps.js).
// Must stay the outermost wrapper, or its build hooks are dropped.
const posthogSourcemaps = buildPostHogSourcemapConfig()

export default posthogSourcemaps
  ? withPostHogConfig(withNextIntl(config), posthogSourcemaps)
  : withNextIntl(config)
