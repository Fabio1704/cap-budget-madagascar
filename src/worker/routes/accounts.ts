import { Hono } from 'hono'
import type { Context } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'

import { adoptDemoWorkspace, clearFailures, endSession, isValidEmail, MAX_ATTEMPTS, normalizeEmail, PASSWORD_MIN, recordFailure, retryAfter, SESSION_COOKIE, SESSION_MS, startSession } from '../accounts'
import { isMutationAllowed } from '../auth'
import { requireDb } from '../db'
import { DEMO_COOKIE, readCookie, readDemoSub } from '../demo'
import { hashPassword, verifyPassword } from '../password'
import type { AppContext } from '../env'

export const accounts = new Hono<AppContext>()

accounts.use('*', requireDb)
// These routes are public, so they check the origin themselves.
accounts.use('*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && !isMutationAllowed(c.env, c.req.raw)) {
    return c.json({ error: 'Cross-origin request refused.' }, 403)
  }
  await next()
})

async function finish(c: Context<AppContext>, accountId: string, status: 200 | 201) {
  const db = c.get('db')
  const token = await startSession(db, accountId)
  setCookie(c, SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    maxAge: Math.floor(SESSION_MS / 1000),
  })
  // The guest cookie has no use now: the account keeps the data.
  deleteCookie(c, DEMO_COOKIE, { path: '/' })
  const demoSub = readDemoSub(c.req.raw)
  if (demoSub) await adoptDemoWorkspace(db, demoSub, accountId)
  return c.json({ ok: true }, status)
}

accounts.post('/register', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string }
  const email = normalizeEmail(body.email ?? '')
  const password = body.password ?? ''
  if (!isValidEmail(email)) return c.json({ error: 'Cette adresse e-mail n’est pas valide.' }, 400)
  if (password.length < PASSWORD_MIN) return c.json({ error: `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.` }, 400)
  if (password.length > 200) return c.json({ error: 'Le mot de passe est trop long.' }, 400)

  const db = c.get('db')
  const existing = await db.prepare(`SELECT id FROM accounts WHERE email = ?`).bind(email).first()
  if (existing) return c.json({ error: 'Un compte existe déjà avec cette adresse.' }, 409)

  const accountId = crypto.randomUUID()
  const name = body.name?.trim().slice(0, 60) || email.split('@')[0]
  const t = Date.now()
  await db
    .prepare(`INSERT INTO accounts (id, email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(accountId, email, name, await hashPassword(password), t, t)
    .run()
  return finish(c, accountId, 201)
})

accounts.post('/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string }
  const email = normalizeEmail(body.email ?? '')
  const password = body.password ?? ''
  if (!isValidEmail(email) || !password) return c.json({ error: 'Adresse ou mot de passe incorrect.' }, 401)

  const db = c.get('db')
  const wait = await retryAfter(db, email)
  if (wait > 0) {
    return c.json({ error: `Trop de tentatives. Réessayez dans ${Math.ceil(wait / 60_000)} minutes.` }, 429)
  }

  const account = await db
    .prepare(`SELECT id, password_hash FROM accounts WHERE email = ?`)
    .bind(email)
    .first<{ id: string; password_hash: string }>()
  if (!account || !(await verifyPassword(password, account.password_hash))) {
    await recordFailure(db, email)
    return c.json({ error: 'Adresse ou mot de passe incorrect.' }, 401)
  }
  await clearFailures(db, email)
  return finish(c, account.id, 200)
})

accounts.post('/logout', async (c) => {
  await endSession(c.get('db'), readCookie(c.req.raw, SESSION_COOKIE))
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// Exposed only so a test can assert the cap exists.
export const LOGIN_ATTEMPT_LIMIT = MAX_ATTEMPTS
