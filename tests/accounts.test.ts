import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import type { Database } from 'bun:sqlite'

import { accountFromRequest, MAX_ATTEMPTS } from '../src/worker/accounts'
import { ensureSchema } from '../src/worker/db'
import type { AppContext, Env } from '../src/worker/env'
import { accounts } from '../src/worker/routes/accounts'
import { memoryDb } from './support/d1'

const origin = 'http://localhost:5173'

function setup() {
  const { sqlite, db } = memoryDb()
  const env = { DB: db } as unknown as Env
  const app = new Hono<AppContext>()
  app.route('/api/auth', accounts)
  return { sqlite, db, env, app }
}

const cookieOf = (response: Response) => (response.headers.get('Set-Cookie') ?? '').split(';')[0]

test('an account is created, signs in and keeps its data', async () => {
  const { sqlite, db, env, app } = setup()
  await ensureSchema(db)
  const register = await app.request(
    `${origin}/api/auth/register`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: ' Rakoto@Exemple.mg ', password: 'motdepasse123', name: 'Rakoto' }) },
    env,
  )
  expect(register.status).toBe(201)
  expect(cookieOf(register)).toStartWith('cap_session=')

  const row = sqlite.query(`SELECT email, name, password_hash FROM accounts`).get() as { email: string; name: string; password_hash: string }
  expect(row.email).toBe('rakoto@exemple.mg')
  expect(row.name).toBe('Rakoto')
  expect(row.password_hash.startsWith('pbkdf2-sha256$')).toBe(true)
  expect(row.password_hash).not.toContain('motdepasse123')
  expect(await register.text()).not.toContain('pbkdf2')

  // The session cookie resolves to the account, with its own workspace id.
  const me = await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: cookieOf(register) } }))
  expect(me?.email).toBe('rakoto@exemple.mg')
  expect(me?.sub).toHaveLength(36)

  // Same address twice is refused.
  const again = await app.request(
    `${origin}/api/auth/register`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@exemple.mg', password: 'motdepasse123' }) },
    env,
  )
  expect(again.status).toBe(409)

  // Wrong password, then the right one.
  const wrong = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@exemple.mg', password: 'mauvais-mot-de-passe' }) },
    env,
  )
  expect(wrong.status).toBe(401)
  const login = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@exemple.mg', password: 'motdepasse123' }) },
    env,
  )
  expect(login.status).toBe(200)
  expect(cookieOf(login)).toStartWith('cap_session=')

  // A session cookie of a deleted account leads to no identity.
  expect(await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: 'cap_session=forged' } }))).toBeNull()
})

test('too many wrong passwords are refused for a while', async () => {
  const { db, env, app } = setup()
  await ensureSchema(db)
  await app.request(
    `${origin}/api/auth/register`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'throttle@exemple.mg', password: 'motdepasse123' }) },
    env,
  )
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const attempt = await app.request(
      `${origin}/api/auth/login`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'throttle@exemple.mg', password: 'faux' }) },
      env,
    )
    expect(attempt.status).toBe(401)
  }
  const blocked = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'throttle@exemple.mg', password: 'motdepasse123' }) },
    env,
  )
  expect(blocked.status).toBe(429)
})

test('a new account takes over the guest data and other origins are refused', async () => {
  const { sqlite, db, env, app } = setup()
  await ensureSchema(db)
  const demoId = crypto.randomUUID()
  const demoSub = `demo:${demoId}`
  sqlite.query(`INSERT INTO workspaces (owner_sub, name, created_at) VALUES (?, 'Mon budget', 1)`).run(demoSub)
  sqlite
    .query(`INSERT INTO transactions (id, owner_sub, label, amount, kind, date, created_at, updated_at) VALUES ('t1', ?, 'Courses', 50000, 'expense', '2026-12-02', 1, 1)`)
    .run(demoSub)

  const response = await app.request(
    `${origin}/api/auth/register`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, cookie: `cap_demo=${demoId}` },
      body: JSON.stringify({ email: 'nouveau@exemple.mg', password: 'motdepasse123' }),
    },
    env,
  )
  expect(response.status).toBe(201)
  const accountId = (await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: cookieOf(response) } })))?.sub
  expect(accountId).toBeTruthy()
  expect((sqlite.query(`SELECT owner_sub FROM transactions WHERE id = 't1'`).get() as { owner_sub: string }).owner_sub).toBe(accountId)
  expect(sqlite.query(`SELECT owner_sub FROM workspaces WHERE owner_sub LIKE 'demo:%'`).get()).toBeNull()

  const foreign = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ email: 'nouveau@exemple.mg', password: 'motdepasse123' }) },
    env,
  )
  expect(foreign.status).toBe(403)
})
