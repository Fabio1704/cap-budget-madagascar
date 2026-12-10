import type { FreebuffUser } from '@freebuff/auth'

import { ensureSchema, now } from './db'
import { readCookie } from './demo'
import type { Env } from './env'

// A real account of this site: e-mail and password, stored in D1. It works
// without a Freebuff account, and the data follows the person to any device.
export const SESSION_COOKIE = 'cap_session'
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000
export const MAX_ATTEMPTS = 10
export const ATTEMPT_WINDOW_MS = 15 * 60 * 1000

export const normalizeEmail = (email: string) => email.trim().toLowerCase()
export const isValidEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
// New accounts need a real Google address. The site cannot check that a
// Gmail address exists, so this only enforces the @gmail.com ending.
export const isGmailEmail = (email: string) => isValidEmail(email) && email.endsWith('@gmail.com')
export const PASSWORD_MIN = 8

export const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Only a hash of the session token is stored, so a database dump cannot be
// replayed as a live session.
async function sessionKey(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function startSession(db: D1Database, accountId: string): Promise<string> {
  const token = randomToken()
  await db
    .prepare(`INSERT INTO sessions (id, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)`)
    .bind(await sessionKey(token), accountId, now(), now() + SESSION_MS)
    .run()
  return token
}

export async function endSession(db: D1Database, token: string | null): Promise<void> {
  if (!token) return
  await db.prepare(`DELETE FROM sessions WHERE id = ?`).bind(await sessionKey(token)).run()
}

/** Resolves the account that owns the session cookie of this request. */
export async function accountFromRequest(env: Env, request: Request): Promise<FreebuffUser | null> {
  const db = env.DB
  const token = readCookie(request, SESSION_COOKIE)
  if (!db || !token) return null
  await ensureSchema(db)
  const row = await db
    .prepare(
      `SELECT a.id AS id, a.email AS email, a.name AS name, s.expires_at AS expires_at
       FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.id = ?`,
    )
    .bind(await sessionKey(token))
    .first<{ id: string; email: string; name: string; expires_at: number }>()
  if (!row) return null
  if (Number(row.expires_at) < now()) {
    await endSession(db, token)
    return null
  }
  return { sub: row.id, email: row.email, name: row.name, email_verified: true }
}

// Too many wrong passwords in a row block further tries for a while.
export async function retryAfter(db: D1Database, key: string): Promise<number> {
  const row = await db.prepare(`SELECT attempts, reset_at FROM login_throttle WHERE key = ?`).bind(key).first<{ attempts: number; reset_at: number }>()
  if (!row) return 0
  const left = Number(row.reset_at) - now()
  if (left <= 0 || Number(row.attempts) < MAX_ATTEMPTS) return 0
  return left
}

export async function recordFailure(db: D1Database, key: string): Promise<void> {
  const row = await db.prepare(`SELECT attempts, reset_at FROM login_throttle WHERE key = ?`).bind(key).first<{ attempts: number; reset_at: number }>()
  if (!row || Number(row.reset_at) <= now()) {
    await db
      .prepare(`INSERT INTO login_throttle (key, attempts, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET attempts = 1, reset_at = excluded.reset_at`)
      .bind(key, now() + ATTEMPT_WINDOW_MS)
      .run()
    return
  }
  await db.prepare(`UPDATE login_throttle SET attempts = attempts + 1 WHERE key = ?`).bind(key).run()
}

export async function clearFailures(db: D1Database, key: string): Promise<void> {
  await db.prepare(`DELETE FROM login_throttle WHERE key = ?`).bind(key).run()
}

/**
 * Gives the data entered in the guest space to the new account instead of
 * losing it. An account that already has a space keeps its own data.
 */
export async function adoptDemoWorkspace(db: D1Database, demoSub: string, accountId: string): Promise<void> {
  const demoSpace = await db.prepare(`SELECT name FROM workspaces WHERE owner_sub = ?`).bind(demoSub).first<{ name: string }>()
  if (!demoSpace) return
  const ownSpace = await db.prepare(`SELECT owner_sub FROM workspaces WHERE owner_sub = ?`).bind(accountId).first()
  if (ownSpace) return
  await db.batch([
    db.prepare(`UPDATE workspaces SET owner_sub = ? WHERE owner_sub = ?`).bind(accountId, demoSub),
    db.prepare(`UPDATE transactions SET owner_sub = ? WHERE owner_sub = ?`).bind(accountId, demoSub),
    db.prepare(`UPDATE categories SET owner_sub = ? WHERE owner_sub = ?`).bind(accountId, demoSub),
    db.prepare(`UPDATE goals SET owner_sub = ? WHERE owner_sub = ?`).bind(accountId, demoSub),
    db.prepare(`DELETE FROM demo_activity WHERE owner_sub = ?`).bind(demoSub),
  ])
}
