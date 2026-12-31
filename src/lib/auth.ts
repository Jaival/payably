import { db } from '@/db'
import * as schema from '@/db/schema'
import { env as clientEnv } from '@/env/client'
import { env } from '@/env/server'
import { ResetPasswordEmail } from '@/emails/reset-password'
import { VerifyEmail } from '@/emails/verify-email'
import { deleteOwnBusinesses } from '@/lib/account'
import {
  defaultAppearance,
  palettes,
  strengths,
  styles,
} from '@/lib/appearance'
import { emailEnabled, sendEmail } from '@/lib/email/send'
import { log } from '@/lib/logger'
import { ensurePersonalOrganization } from '@/lib/organization'
import { displayName } from '@/lib/validation'
import { waitUntil } from '@vercel/functions'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api'
import { generateRandomString } from 'better-auth/crypto'
import { nextCookies } from 'better-auth/next-js'
import { oAuthProxy, organization } from 'better-auth/plugins'
import { and, eq, like } from 'drizzle-orm'

// Preview deployments get a new URL each time, which Google won't accept as a
// redirect URI. On Vercel, the OAuth proxy sends previews through the
// production callback and hands the profile back to the preview.
const productionURL = env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
  : undefined
const useOAuthProxy = !!(env.VERCEL && productionURL && env.OAUTH_PROXY_SECRET)
const isProduction = env.VERCEL_ENV === 'production'

export const googleEnabled = !!(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
)

export const auth = betterAuth({
  appName: 'Payably',
  baseURL: clientEnv.NEXT_PUBLIC_APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  advanced: { database: { generateId: 'uuid' } },
  // Counted in the database: in memory, each serverless instance would keep
  // its own count. Only on in production builds (Better Auth's default).
  rateLimit: {
    storage: 'database',
    // Takes a password, so as strict as Better Auth is on sign-in.
    customRules: { '/delete-user': { window: 10, max: 3 } },
  },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: ({ id }) => deleteOwnBusinesses(id),
    },
    // Read with userAppearance(), saved by the appearance settings action.
    additionalFields: {
      uiStyle: {
        type: [...styles],
        required: false,
        defaultValue: defaultAppearance.style,
        input: false,
      },
      uiPalette: {
        type: [...palettes],
        required: false,
        defaultValue: defaultAppearance.palette,
        input: false,
      },
      uiStrength: {
        type: [...strengths],
        required: false,
        defaultValue: defaultAppearance.strength,
        input: false,
      },
    },
  },
  // No session.cookieCache: every request reads the session from the
  // database, so one that is signed out or revoked stops working at once.
  // Better Auth passes the error, if any, as an argument or under `error`.
  logger: {
    log: (level, message, ...args) => {
      const error = args
        .map((arg) => (arg instanceof Error ? arg : arg?.error))
        .find((arg) => arg instanceof Error)
      log[level](message, { source: 'better-auth', ...(error && { error }) })
    },
  },
  // Each deployment trusts only its own addresses. Production needs no preview
  // here: the OAuth proxy returns to the address in its encrypted state.
  trustedOrigins: (isProduction
    ? [env.VERCEL_PROJECT_PRODUCTION_URL]
    : [env.VERCEL_URL, env.VERCEL_BRANCH_URL]
  )
    .filter((host) => host !== undefined)
    .map((host) => `https://${host}`),
  emailAndPassword: {
    enabled: true,
    // Only once emails can be delivered; otherwise nobody could sign up.
    requireEmailVerification: emailEnabled,
    revokeSessionsOnPasswordReset: true,
    // Signing up again before confirming sends a fresh link. The page says
    // the same for every address, whether or not it has an account.
    onExistingUserSignUp: async ({ user }) => {
      if (!user.emailVerified) await sendSetPasswordLink(user.email)
    },
    // Sent in the background so response time doesn't reveal whether the
    // account exists.
    sendResetPassword: async ({ user, url }) => {
      waitUntil(
        sendEmail({
          to: user.email,
          sentAs: { type: 'account' },
          ...(user.emailVerified
            ? {
                subject: 'Reset your Payably password',
                react: ResetPasswordEmail({ url }),
              }
            : {
                subject: 'Confirm your email for Payably',
                react: VerifyEmail({ url }),
              }),
        }),
      )
    },
    // Only the emailed link gets here, so it confirms the address too.
    onPasswordReset: async ({ user }) => {
      await db
        .update(schema.user)
        .set({ emailVerified: true })
        .where(eq(schema.user.id, user.id))
      await deletePasswordLinks(user.id)
    },
  },
  emailVerification: {
    sendOnSignUp: emailEnabled,
    // Signing in unverified sends a fresh link.
    sendOnSignIn: emailEnabled,
    // Confirming an email and choosing the password are one step, so the
    // password always comes from whoever reads the inbox. Better Auth's own
    // link confirms the email and keeps the password, so it is never sent.
    sendVerificationEmail: ({ user }) => sendSetPasswordLink(user.email),
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          // Sign-in only goes through Google's own page.
          disableIdTokenSignIn: true,
        },
      }
    : {},
  databaseHooks: {
    session: {
      create: {
        // Solo-first tenancy: every user works inside their own organization,
        // created on first sign-in and active on every session.
        before: async (session) => {
          const organizationId = await ensurePersonalOrganization(
            session.userId,
          )
          return { data: { ...session, activeOrganizationId: organizationId } }
        },
      },
    },
  },
  hooks: {
    // The app has no team features, so the organization plugin only provides
    // the tables and the session's active organization. Its endpoints (invite,
    // remove, switch, ...) stay closed until something needs them. ctx.path is
    // the matched route, not the requested URL.
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path.startsWith('/organization/') ||
        // Not used either: forms that need the password send it along.
        ctx.path === '/verify-password'
      ) {
        throw new APIError('NOT_FOUND')
      }
      // Where the OAuth proxy signs people in on a preview. Production only
      // passes the Google profile on.
      if (
        isProduction &&
        (ctx.path === '/callback/:id/oauth-proxy' ||
          ctx.path === '/oauth-proxy-callback')
      ) {
        throw new APIError('NOT_FOUND')
      }
      // Better Auth checks a password only if one is sent.
      if (ctx.path === '/delete-user' && !ctx.body?.password) {
        const session = await getSessionFromCtx(ctx)
        if (
          session &&
          (await ctx.context.internalAdapter.findCredentialAccount(
            session.user.id,
          ))
        ) {
          throw new APIError('BAD_REQUEST', { message: 'Enter your password.' })
        }
      }
      const signUp = ctx.path === '/sign-up/email'
      // Better Auth takes any name. Checked before it looks the email up, so
      // the answer doesn't show whether the account exists.
      if (
        signUp ||
        (ctx.path === '/update-user' && ctx.body?.name !== undefined)
      ) {
        const name = displayName('Enter your name').safeParse(ctx.body?.name)
        if (!name.success) {
          throw new APIError('BAD_REQUEST', {
            message: `Name: ${name.error.issues[0].message}`,
          })
        }
        return {
          context: {
            body: {
              ...ctx.body,
              name: name.data,
              // The emailed link sets the password. Until then nobody knows it.
              ...(signUp &&
                emailEnabled && { password: generateRandomString(32) }),
            },
          },
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/change-password') return
      // Has the user only if the password was changed.
      const { user } = ctx.context.returned as { user?: { id: string } }
      if (user) await deletePasswordLinks(user.id)
    }),
  },
  plugins: [
    organization(),
    ...(useOAuthProxy
      ? [oAuthProxy({ productionURL, secret: env.OAUTH_PROXY_SECRET })]
      : []),
    // nextCookies must stay last.
    nextCookies(),
  ],
})

// Goes out through sendResetPassword above.
async function sendSetPasswordLink(email: string): Promise<void> {
  await auth.api.requestPasswordReset({
    body: { email, redirectTo: '/reset-password?new' },
  })
}

// Once the password is set or changed, no link sent earlier may replace it.
async function deletePasswordLinks(userId: string) {
  await db
    .delete(schema.verification)
    .where(
      and(
        eq(schema.verification.value, userId),
        like(schema.verification.identifier, 'reset-password:%'),
      ),
    )
}

export { emailEnabled }

export type Session = typeof auth.$Infer.Session
