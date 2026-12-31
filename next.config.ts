import { withSentryConfig } from '@sentry/nextjs/config'
import type { NextConfig } from 'next'

import { env } from './src/env/client'
import './src/env/server'

// What pages may load, and from where. Inline scripts stay allowed: Next.js
// starts pages with them, and allowing only its own takes a nonce per
// request, so a proxy in front of every page, which was removed for its cost
// on Vercel. Scripts from other sites are still blocked, as is sending data
// to them.
const contentSecurityPolicy = [
  "default-src 'self'",
  // React's development build uses eval for its error stacks.
  `script-src 'self' 'unsafe-inline'${env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Business logos, their preview before upload (blob:), and the profile
  // photos of users who sign in with Google.
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://*.googleusercontent.com",
  // Sentry's errors and traces.
  `connect-src 'self'${env.NEXT_PUBLIC_SENTRY_DSN ? ` ${new URL(env.NEXT_PUBLIC_SENTRY_DSN).origin}` : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  // Two years. Browsers ignore it over plain http, so localhost is fine.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // The public invoice is stricter: its link is a secret (see its metadata).
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

const nextConfig: NextConfig = {
  headers: () => [
    { source: '/:path*', headers: securityHeaders },
    // Public invoices: the page says so too, but its PDF can't.
    {
      source: '/i/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    },
  ],
  // Self-contained server in .next/standalone, for the Docker image.
  output: 'standalone',
  // Fonts the invoice PDF embeds, read from disk when it renders: for the
  // PDF downloads and for the copy attached to invoice emails.
  outputFileTracingIncludes: {
    '/i/**': ['./src/components/invoices/fonts/*.ttf'],
    '/invoices/**': ['./src/components/invoices/fonts/*.ttf'],
  },
}

export default withSentryConfig(nextConfig, {
  org: 'jaival',
  project: 'invoicely',
  // Uploads source maps on production builds. Without it, upload is skipped.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  silent: !process.env.CI,
})
