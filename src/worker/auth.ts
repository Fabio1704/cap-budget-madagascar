import { createFreebuffAuth, isSameOriginRequest } from '@freebuff/auth'
import type { FreebuffAuth, FreebuffUser } from '@freebuff/auth'
import type { Context, MiddlewareHandler } from 'hono'

import type { AppContext, Env } from './env'
import { accountFromRequest } from './accounts'
import { DEMO_COOKIE, DEMO_PREFIX, isDemoSub, readDemoSub } from './demo'

export { DEMO_COOKIE, DEMO_PREFIX, isDemoSub }

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])
// Preview builds run on a *.freebuff.site host, so the local demo user works
// there too. A deployed site gets APP_ORIGIN injected and therefore uses real
// auth instead of this path.
const PREVIEW_HOST = /\.freebuff\.site$/
const PRIVATE_HOST = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/

// One development identity, honoured only on a loopback or preview origin when
// no client ID or canonical origin is configured. It lets the template run
// before auth is provisioned and can never activate on a deployed site (its
// origin has neither form).
export const DEV_USER: FreebuffUser = {
  sub: 'dev-user',
  name: 'Alex Morgan',
  email: 'alex@yourcompany.com',
  email_verified: true,
}

export function isLoopback(request: Request): boolean {
  return LOOPBACK.has(new URL(request.url).hostname)
}

export function isDevelopmentOriginHeader(request: Request): boolean {
  const value = request.headers.get('origin')
  if (!value || value === 'null') return false
  try {
    return isDevelopmentOrigin(new Request(value))
  } catch {
    return false
  }
}

export function isDevelopmentOrigin(request: Request): boolean {
  const hostname = new URL(request.url).hostname
  return LOOPBACK.has(hostname) || PREVIEW_HOST.test(hostname) || PRIVATE_HOST.test(hostname)
}

export function authMode(env: Env, request: Request): 'freebuff' | 'development' | 'off' {
  if (env.FREEBUFF_CLIENT_ID && env.APP_ORIGIN) return 'freebuff'
  return !env.FREEBUFF_CLIENT_ID && !env.APP_ORIGIN && isDevelopmentOrigin(request) ? 'development' : 'off'
}

let cached: { key: string; auth: FreebuffAuth } | undefined

/** One auth instance per isolate; recreated only if the config changes. */
export function getAuth(env: Env): FreebuffAuth | null {
  if (!env.FREEBUFF_CLIENT_ID || !env.APP_ORIGIN) return null
  const baseUrl = env.APP_ORIGIN
  const key = `${env.FREEBUFF_CLIENT_ID}|${env.FREEBUFF_ISSUER ?? ''}|${baseUrl}`
  if (cached?.key !== key) {
    cached = {
      key,
      auth: createFreebuffAuth({
        clientId: env.FREEBUFF_CLIENT_ID,
        issuer: env.FREEBUFF_ISSUER || undefined,
        baseUrl,
        allowInsecureLocalhost: new URL(baseUrl).protocol === 'http:' && LOOPBACK.has(new URL(baseUrl).hostname),
      }),
    }
  }
  return cached.auth
}

export type AuthKind = 'freebuff' | 'account' | 'development' | 'demo'

function demoCookie(id: string, request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${DEMO_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`
}

/** A signed-in visitor, a real account of this site, or null. */
export async function resolveIdentity(
  env: Env,
  request: Request,
): Promise<{ user: FreebuffUser; kind: Exclude<AuthKind, 'demo'> } | null> {
  const auth = getAuth(env)
  if (auth) {
    const user = await auth.getUser(request)
    if (user) return { user, kind: 'freebuff' }
  } else if (authMode(env, request) === 'development') {
    return { user: DEV_USER, kind: 'development' }
  }
  const account = await accountFromRequest(env, request)
  return account ? { user: account, kind: 'account' } : null
}

export async function currentUser(env: Env, request: Request): Promise<FreebuffUser | null> {
  return (await resolveIdentity(env, request))?.user ?? null
}

export function appOrigin(env: Env, request: Request): string | null {
  return env.APP_ORIGIN || (authMode(env, request) === 'development' ? new URL(request.url).origin : null)
}

/** Mutations need a same-origin request, even on the public routes. */
export function isMutationAllowed(env: Env, request: Request): boolean {
  // The site can answer on another domain (a custom domain), so the origin that
  // serves the request is always accepted. A foreign origin never matches it.
  if (isSameOriginRequest(request, new URL(request.url).origin)) return true
  const origin = appOrigin(env, request)
  const sameOrigin = origin !== null && isSameOriginRequest(request, origin)
  // In a preview the proxy forwards a private Host header, so the Origin is a
  // preview host instead of the computed app origin. Accept only that
  // development case; foreign origins stay refused, even locally.
  const fromPreview = authMode(env, request) === 'development' && isDevelopmentOriginHeader(request)
  return sameOrigin || fromPreview
}

/** Requires a signed-in user and, for mutations, a same-origin request. */
export const requireUser: MiddlewareHandler<AppContext> = async (c, next) => {
  c.header('Cache-Control', 'private, no-store')
  const request = c.req.raw
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isMutationAllowed(c.env, request)) {
    return c.json({ error: 'Cross-origin request refused.' }, 403)
  }
  const identity = await resolveIdentity(c.env, request)
  if (identity) {
    c.set('user', identity.user)
    c.set('authKind', identity.kind)
    await next()
    return
  }
  // No Freebuff user and no account: the visitor gets a private guest space,
  // keyed by a random cookie. The id is unguessable, so one visitor cannot read
  // another visitor's data.
  const existing = readDemoSub(request)
  const demoId = existing ? existing.slice(DEMO_PREFIX.length) : crypto.randomUUID()
  if (!existing) c.header('Set-Cookie', demoCookie(demoId, request))
  c.set('user', { sub: `${DEMO_PREFIX}${demoId}`, name: 'Invité', email_verified: false })
  c.set('authKind', 'demo')
  await next()
}

export function privateJson<T>(c: Context<AppContext>, body: T, status = 200) {
  c.header('Cache-Control', 'private, no-store')
  return c.json(body as never, status as never)
}
