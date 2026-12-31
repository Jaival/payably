import { deleteAfterTests } from '@/test/organizations'
import { generateKeyPairSync, sign } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'

const production = 'https://payably.example'
const preview = 'https://payably-abc123-jaival-projects.vercel.app'
const branch = 'https://payably-git-topic-jaival-projects.vercel.app'
const other = 'https://payably-other-jaival-projects.vercel.app'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// The auth instance a Vercel deployment runs. Its settings are read once, when
// the module loads.
async function deploy(environment: 'production' | 'preview') {
  const url = environment === 'production' ? production : preview
  const variables = {
    VERCEL: '1',
    VERCEL_ENV: environment,
    VERCEL_URL: new URL(preview).host,
    VERCEL_BRANCH_URL: new URL(branch).host,
    VERCEL_PROJECT_PRODUCTION_URL: new URL(production).host,
    NEXT_PUBLIC_APP_URL: url,
    OPERATOR_ADDRESS: 'Test street 1',
    GOOGLE_CLIENT_ID: 'google-client',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    OAUTH_PROXY_SECRET: 'shared-by-production-and-previews',
  }
  for (const [name, value] of Object.entries(variables)) vi.stubEnv(name, value)
  vi.resetModules()
  const { auth } = await import('@/lib/auth')
  // Off under NODE_ENV=test, on everywhere else.
  ;(await auth.$context).skipOriginCheck = false
  return {
    get: (path: string) => auth.handler(new Request(new URL(path, url))),
    post: (path: string, body: object) =>
      auth.handler(
        new Request(new URL(path, url), {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: url },
          body: JSON.stringify(body),
        }),
      ),
  }
}

it.each([
  ['production', [production], [preview, branch, other]],
  ['preview', [preview, branch], [production, other]],
] as const)('%s trusts only its own addresses', async (name, own, foreign) => {
  const { post } = await deploy(name)
  const redirectTo = async (origin: string) =>
    (
      await post('/api/auth/request-password-reset', {
        email: 'nobody@example.com',
        redirectTo: `${origin}/reset-password`,
      })
    ).status

  for (const origin of own) expect(await redirectTo(origin), origin).toBe(200)
  for (const origin of foreign)
    expect(await redirectTo(origin), origin).toBe(403)
})

it('signs in with Google on a preview, through production', async () => {
  const email = `${crypto.randomUUID()}@example.com`
  const claims = { sub: email, email, email_verified: true, name: 'Ada' }
  const idToken = ['{"alg":"RS256"}', JSON.stringify(claims), 'signature']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.')

  const onPreview = await deploy('preview')
  const start = await onPreview.post('/api/auth/sign-in/social', {
    provider: 'google',
    callbackURL: '/dashboard',
  })
  const google = new URL((await start.json()).url)
  expect(google.searchParams.get('redirect_uri')).toBe(
    `${production}/api/auth/callback/google`,
  )

  const onProduction = await deploy('production')
  vi.stubGlobal('fetch', async () =>
    Response.json({ access_token: 'access', id_token: idToken }),
  )
  const state = encodeURIComponent(google.searchParams.get('state')!)
  const relayed = await onProduction.get(
    `/api/auth/callback/google?code=code&state=${state}`,
  )
  const back = new URL(relayed.headers.get('location')!)
  expect(back.origin).toBe(preview)

  // Production passes the profile on, but never signs anyone in with it.
  const path = back.pathname + back.search
  expect((await onProduction.get(path)).status).toBe(404)
  expect(
    (await onProduction.get(`/api/auth/oauth-proxy-callback${back.search}`))
      .status,
  ).toBe(404)

  const done = await onPreview.get(path)
  expect(done.headers.get('location')).toBe('/dashboard')
  expect(done.headers.getSetCookie().join()).toContain('session_token=')
  await deleteAfterTests(email)
})

it('does not sign in with a Google token sent to it directly', async () => {
  const { post } = await deploy('production')
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  })
  vi.stubGlobal('fetch', async () =>
    Response.json({
      keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'key' }],
    }),
  )
  const now = Math.floor(Date.now() / 1000)
  const unsigned = [
    { alg: 'RS256', kid: 'key' },
    {
      iss: 'https://accounts.google.com',
      aud: 'google-client',
      sub: 'ada',
      email: 'ada@example.com',
      email_verified: true,
      name: 'Ada',
      iat: now,
      exp: now + 3600,
    },
  ]
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .join('.')
  const signature = sign('sha256', Buffer.from(unsigned), privateKey)
  const token = `${unsigned}.${signature.toString('base64url')}`

  const response = await post('/api/auth/sign-in/social', {
    provider: 'google',
    idToken: { token },
  })
  expect(response.status).toBe(404)
  expect(response.headers.getSetCookie()).toEqual([])
})
