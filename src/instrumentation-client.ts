import * as Sentry from '@sentry/nextjs'

import { env } from '@/env/client'
import { sentryEnvironment } from '@/lib/sentry-environment'
import { sentryPrivacy } from '@/lib/sentry-privacy'

// The page address of a public invoice is its secret, and its visitors are
// our users' clients, so Sentry stays off there.
const isPublicInvoice = window.location.pathname.startsWith('/i/')

// Browser runtime. Without a DSN, Sentry stays off. No session replay: it
// stores an ID in the browser, which needs the visitor's consent in the EU,
// and it records links, so searches for a client's name too.
Sentry.init({
  dsn: env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !isPublicInvoice,
  environment: sentryEnvironment,
  ...sentryPrivacy,
  tracesSampleRate: env.NODE_ENV === 'development' ? 1.0 : 0.1,
})

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
