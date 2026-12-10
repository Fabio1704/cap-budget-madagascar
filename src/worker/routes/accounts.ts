import { Hono } from 'hono'
import type { Context } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'

import { adoptDemoWorkspace, clearFailures, endSession, isGmailEmail, isValidEmail, MAX_ATTEMPTS, normalizeEmail, PASSWORD_MIN, randomToken, recordFailure, retryAfter, SESSION_COOKIE, SESSION_MS, startSession } from '../accounts'
import { isMutationAllowed } from '../auth'
import { requireDb } from '../db'
import { DEMO_COOKIE, readCookie, readDemoSub } from '../demo'
import { mailConfigured, mailProblem, sendMail } from '../mail'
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

async function finish(c: Context<AppContext>, accountId: string, status: 200 | 201, redirectTo?: string) {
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
  if (redirectTo) return c.redirect(redirectTo)
  return c.json({ ok: true }, status)
}

// Sign-up is in two steps: first a 6-digit code goes to the address, then
// the account is created only with that code. A made-up @gmail.com address
// has no inbox, so nobody can read its code and nobody can sign up with it.
// Only a hash of the code is stored; it lives 15 minutes and allows 5 tries.
const VERIFY_MS = 15 * 60 * 1000
const VERIFY_MAX_TRIES = 5

function newCode(): string {
  const values = crypto.getRandomValues(new Uint32Array(1))
  return String(values[0] % 1_000_000).padStart(6, '0')
}

accounts.post('/register/send-code', async (c) => {
  if (!(await mailConfigured(c.env))) {
    return c.json({ error: 'L’envoi d’e-mail n’est pas encore configuré sur ce site.' }, 503)
  }
  const body = (await c.req.json().catch(() => ({}))) as { email?: string }
  const email = normalizeEmail(body.email ?? '')
  if (!isValidEmail(email)) return c.json({ error: 'Cette adresse e-mail n’est pas valide.' }, 400)
  if (!isGmailEmail(email)) return c.json({ error: 'Utilisez une adresse Gmail qui se termine par @gmail.com, ou connectez-vous avec Google.' }, 400)

  const db = c.get('db')
  const existing = await db.prepare(`SELECT id FROM accounts WHERE email = ?`).bind(email).first()
  if (existing) return c.json({ error: 'Un compte existe déjà avec cette adresse.' }, 409)

  const recent = await db
    .prepare(`SELECT created_at FROM email_verifications WHERE email = ?`)
    .bind(email)
    .first<{ created_at: number }>()
  if (recent && Date.now() - Number(recent.created_at) < 60_000) {
    return c.json({ error: 'Attendez une minute avant de demander un autre code.' }, 429)
  }

  const code = newCode()
  const t = Date.now()
  await db
    .prepare(
      `INSERT INTO email_verifications (email, code_hash, attempts, expires_at, created_at) VALUES (?, ?, 0, ?, ?)
       ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = excluded.created_at`,
    )
    .bind(email, await hashToken(`${email}:${code}`), t + VERIFY_MS, t)
    .run()
  const sent = await sendMail(c.env, {
    to: email,
    subject: 'Cap — votre code de confirmation',
    text: [
      'Bonjour,',
      '',
      'Vous créez un compte Cap avec cette adresse.',
      `Votre code de confirmation est : ${code}`,
      'Il est valable 15 minutes.',
      '',
      'Si vous n’avez rien demandé, ignorez ce message : aucun compte ne sera créé.',
    ].join('\n'),
  })
  if (!sent.ok) return c.json({ error: mailProblem(sent) }, 502)
  c.header('Cache-Control', 'private, no-store')
  return c.json({ ok: true })
})

accounts.post('/register', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string; code?: string }
  const email = normalizeEmail(body.email ?? '')
  const password = body.password ?? ''
  const code = (body.code ?? '').replace(/\s/g, '')
  if (!isValidEmail(email)) return c.json({ error: 'Cette adresse e-mail n’est pas valide.' }, 400)
  if (!isGmailEmail(email)) return c.json({ error: 'Utilisez une adresse Gmail qui se termine par @gmail.com, ou connectez-vous avec Google.' }, 400)
  if (password.length < PASSWORD_MIN) return c.json({ error: `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.` }, 400)
  if (password.length > 200) return c.json({ error: 'Le mot de passe est trop long.' }, 400)
  if (!/^\d{6}$/.test(code)) return c.json({ error: 'Entrez le code à 6 chiffres envoyé à votre adresse.' }, 400)

  const db = c.get('db')
  const existing = await db.prepare(`SELECT id FROM accounts WHERE email = ?`).bind(email).first()
  if (existing) return c.json({ error: 'Un compte existe déjà avec cette adresse.' }, 409)

  const pending = await db
    .prepare(`SELECT code_hash, attempts, expires_at FROM email_verifications WHERE email = ?`)
    .bind(email)
    .first<{ code_hash: string; attempts: number; expires_at: number }>()
  if (!pending) return c.json({ error: 'Demandez d’abord un code à votre adresse.' }, 400)
  if (Number(pending.expires_at) < Date.now()) {
    await db.prepare(`DELETE FROM email_verifications WHERE email = ?`).bind(email).run()
    return c.json({ error: 'Ce code a expiré. Demandez-en un autre.' }, 400)
  }
  if (Number(pending.attempts) >= VERIFY_MAX_TRIES) {
    return c.json({ error: 'Trop d’essais. Demandez un nouveau code.' }, 400)
  }
  if ((await hashToken(`${email}:${code}`)) !== pending.code_hash) {
    await db.prepare(`UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?`).bind(email).run()
    return c.json({ error: 'Ce code ne correspond pas. Vérifiez le code reçu.' }, 400)
  }
  await db.prepare(`DELETE FROM email_verifications WHERE email = ?`).bind(email).run()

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

// "Mot de passe oublié": the site sends one e-mail with a link. Only a hash of
// the link token is stored, the link lives one hour, and the answer never says
// whether the address has an account.
const RESET_MS = 60 * 60 * 1000

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

accounts.post('/forgot', async (c) => {
  if (!(await mailConfigured(c.env))) {
    return c.json({ error: 'L’envoi d’e-mail n’est pas encore configuré sur ce site.' }, 503)
  }
  const body = (await c.req.json().catch(() => ({}))) as { email?: string }
  const email = normalizeEmail(body.email ?? '')
  if (!isValidEmail(email)) return c.json({ error: 'Cette adresse e-mail n’est pas valide.' }, 400)

  const db = c.get('db')
  const throttle = `forgot:${email}`
  const wait = await retryAfter(db, throttle)
  if (wait > 0) {
    return c.json({ error: `Trop de demandes. Réessayez dans ${Math.ceil(wait / 60_000)} minutes.` }, 429)
  }
  await recordFailure(db, throttle)

  const account = await db.prepare(`SELECT id, name FROM accounts WHERE email = ?`).bind(email).first<{ id: string; name: string }>()
  if (account) {
    const token = randomToken()
    const t = Date.now()
    await db
      .prepare(`INSERT INTO password_resets (id, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)`)
      .bind(await hashToken(token), account.id, t, t + RESET_MS)
      .run()
    const link = `${new URL(c.req.url).origin}/mot-de-passe-oublie?token=${token}`
    const sent = await sendMail(c.env, {
      to: email,
      subject: 'Cap — votre nouveau mot de passe',
      text: [
        `Bonjour ${account.name},`,
        '',
        'Vous avez demandé un nouveau mot de passe pour votre budget Cap.',
        `Ouvrez ce lien dans l’heure qui suit : ${link}`,
        '',
        'Si vous n’avez rien demandé, ignorez ce message : votre mot de passe ne change pas.',
      ].join('\n'),
    })
    if (!sent.ok) return c.json({ error: mailProblem(sent) }, 502)
  }
  c.header('Cache-Control', 'private, no-store')
  return c.json({ ok: true })
})

accounts.post('/reset', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { token?: string; password?: string }
  const token = (body.token ?? '').trim()
  const password = body.password ?? ''
  if (!token) return c.json({ error: 'Ce lien n’est pas valide.' }, 400)
  if (password.length < PASSWORD_MIN) return c.json({ error: `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.` }, 400)
  if (password.length > 200) return c.json({ error: 'Le mot de passe est trop long.' }, 400)

  const db = c.get('db')
  const row = await db
    .prepare(`SELECT account_id, expires_at, used_at FROM password_resets WHERE id = ?`)
    .bind(await hashToken(token))
    .first<{ account_id: string; expires_at: number; used_at: number | null }>()
  if (!row || row.used_at !== null || Number(row.expires_at) < Date.now()) {
    return c.json({ error: 'Ce lien a expiré ou a déjà servi. Demandez-en un autre.' }, 400)
  }

  const t = Date.now()
  await db.batch([
    db.prepare(`UPDATE accounts SET password_hash = ?, updated_at = ? WHERE id = ?`).bind(await hashPassword(password), t, row.account_id),
    // Every old session ends: a stolen cookie cannot keep the account.
    db.prepare(`DELETE FROM sessions WHERE account_id = ?`).bind(row.account_id),
    db.prepare(`UPDATE password_resets SET used_at = ? WHERE id = ?`).bind(t, await hashToken(token)),
    db.prepare(`DELETE FROM password_resets WHERE account_id = ? AND used_at IS NULL`).bind(row.account_id),
  ])
  c.header('Cache-Control', 'private, no-store')
  return c.json({ ok: true })
})

// Se connecter avec Google. Two steps: open Google, then come back here. The
// account is found by the e-mail Google confirms, or created without a
// password (a random one nobody knows), so only Google can open it.
const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO = 'https://www.googleapis.com/oauth2/v3/userinfo'
const STATE_COOKIE = 'cap_oauth_state'

export const googleConfigured = (env: { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string }) =>
  Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)

accounts.get('/google', (c) => {
  if (!googleConfigured(c.env)) return c.json({ error: 'La connexion Google n’est pas configurée sur ce site.' }, 503)
  const origin = new URL(c.req.url).origin
  const state = randomToken()
  setCookie(c, STATE_COOKIE, state, { path: '/', httpOnly: true, sameSite: 'Lax', secure: origin.startsWith('https:'), maxAge: 600 })
  const target = new URL(GOOGLE_AUTH)
  target.searchParams.set('client_id', c.env.GOOGLE_CLIENT_ID!)
  target.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`)
  target.searchParams.set('response_type', 'code')
  target.searchParams.set('scope', 'openid email profile')
  target.searchParams.set('state', state)
  target.searchParams.set('prompt', 'select_account')
  return c.redirect(target.toString())
})

accounts.get('/google/callback', async (c) => {
  const origin = new URL(c.req.url).origin
  const failed = (reason: string) => c.redirect(`${origin}/connexion?erreur=${encodeURIComponent(reason)}`)
  if (!googleConfigured(c.env)) return failed('google')

  const code = c.req.query('code')
  const state = c.req.query('state')
  const expected = readCookie(c.req.raw, STATE_COOKIE)
  deleteCookie(c, STATE_COOKIE, { path: '/' })
  if (!code || !state || !expected || state !== expected) return failed('google')

  const response = await fetch(GOOGLE_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID!,
      client_secret: c.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${origin}/api/auth/google/callback`,
      grant_type: 'authorization_code',
    }),
  })
  if (!response.ok) {
    console.error('google token failed', response.status, await response.text())
    return failed('google')
  }
  const tokens = (await response.json()) as { access_token?: string }
  if (!tokens.access_token) return failed('google')

  const person = await fetch(GOOGLE_USERINFO, { headers: { authorization: `Bearer ${tokens.access_token}` } })
  if (!person.ok) return failed('google')
  const profile = (await person.json()) as { email?: string; email_verified?: boolean; name?: string }
  if (!profile.email || profile.email_verified === false) return failed('email')

  const email = normalizeEmail(profile.email)
  const db = c.get('db')
  let account = await db.prepare(`SELECT id FROM accounts WHERE email = ?`).bind(email).first<{ id: string }>()
  if (!account) {
    const id = crypto.randomUUID()
    const t = Date.now()
    await db
      .prepare(`INSERT INTO accounts (id, email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(id, email, (profile.name ?? email.split('@')[0]).trim().slice(0, 60), await hashPassword(randomToken()), t, t)
      .run()
    account = { id }
  }
  return finish(c, account.id, 200, '/tableau-de-bord')
})

accounts.post('/logout', async (c) => {
  await endSession(c.get('db'), readCookie(c.req.raw, SESSION_COOKIE))
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// The signed-in Cap account can fix the name it shows ("Test Fabio" was our
// own test name; the owner never sees it again after a rename, here or by
// simply deleting the account below).
accounts.patch('/account/name', async (c) => {
  const token = readCookie(c.req.raw, SESSION_COOKIE)
  if (!token) return c.json({ error: 'Connectez-vous pour changer de nom.' }, 401)
  const db = c.get('db')
  const account = await (async () => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    const key = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    return db.prepare(`SELECT account_id FROM sessions WHERE id = ?`).bind(key).first<{ account_id: string }>()
  })()
  if (!account) return c.json({ error: 'Connectez-vous pour changer de nom.' }, 401)
  const body = (await c.req.json().catch(() => ({}))) as { name?: string }
  const name = (body.name ?? '').trim().slice(0, 60)
  if (!name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  await db.prepare(`UPDATE accounts SET name = ?, updated_at = ? WHERE id = ?`).bind(name, Date.now(), account.account_id).run()
  return c.json({ ok: true })
})

// Deleting the Cap account removes its data too, then ends the session.
accounts.delete('/account', async (c) => {
  const token = readCookie(c.req.raw, SESSION_COOKIE)
  if (!token) return c.json({ error: 'Connectez-vous pour supprimer le compte.' }, 401)
  const db = c.get('db')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const key = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  const session = await db.prepare(`SELECT account_id FROM sessions WHERE id = ?`).bind(key).first<{ account_id: string }>()
  if (!session) return c.json({ error: 'Connectez-vous pour supprimer le compte.' }, 401)
  const accountId = session.account_id
  await db.batch([
    db.prepare(`DELETE FROM password_resets WHERE account_id = ?`).bind(accountId),
    db.prepare(`DELETE FROM sessions WHERE account_id = ?`).bind(accountId),
    db.prepare(`DELETE FROM transactions WHERE owner_sub = ?`).bind(accountId),
    db.prepare(`DELETE FROM goals WHERE owner_sub = ?`).bind(accountId),
    db.prepare(`DELETE FROM categories WHERE owner_sub = ?`).bind(accountId),
    db.prepare(`DELETE FROM workspaces WHERE owner_sub = ?`).bind(accountId),
    db.prepare(`DELETE FROM accounts WHERE id = ?`).bind(accountId),
  ])
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// Exposed only so a test can assert the cap exists.
export const LOGIN_ATTEMPT_LIMIT = MAX_ATTEMPTS
