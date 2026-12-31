import type { BrowserOptions } from '@sentry/nextjs'

// Removes what Sentry and the server logs must not get: the secrets in public
// invoice links and in the links that set a password, searches (they hold
// client names), and the values Drizzle prints when a query fails ("Failed
// query: ...\nparams: ...", before the stack trace, if there is one).
export function scrubText(text: string) {
  return text
    .replace(/\/i\/[\w-]+/g, '/i/[token]')
    .replace(/\/reset-password\/[\w-]+/g, '/reset-password/[token]')
    .replace(/([?&](?:q|token)=)[^&#\s]*/g, '$1[removed]')
    .replace(/\nparams: [\s\S]*?(?=\n {4}at |$)/g, '\nparams: [removed]')
}

// The same for every string inside plain objects and arrays.
export function scrub<T>(value: T): T
export function scrub(value: unknown): unknown {
  if (typeof value === 'string') return scrubText(value)
  if (Array.isArray(value)) return value.map(scrub)
  if (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, scrub(item)]),
    )
  }
  return value
}

// For every Sentry.init. The SDK collects most of this unless told not to.
export const sentryPrivacy = {
  dataCollection: {
    // IP addresses.
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ['user-agent'] }, response: false },
    httpBodies: [],
    // Searches hold client names.
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  // Console output repeats errors with their values.
  beforeBreadcrumb: (breadcrumb) =>
    breadcrumb.category === 'console' ? null : breadcrumb,
  beforeSend: (event) => scrub(event),
  // Traces are sent as spans, so this covers the address of the request too.
  beforeSendSpan: (span) => scrub(span),
  beforeSendLog: (log) => scrub(log),
} satisfies BrowserOptions
