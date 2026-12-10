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
  const env = { DB: db, RESEND_API_KEY: 'test-key' } as unknown as Env
  const app = new Hono<AppContext>()
  app.route('/api/auth', accounts)
  return { sqlite, db, env, app }
}

const cookieOf = (response: Response) => (response.headers.get('Set-Cookie') ?? '').split(';')[0]

// The mail stub records the last code sent, so tests can sign up like a person.
const codeOf = (registerBody: string) => /code de confirmation est : (\d{6})/.exec(registerBody)?.[1] as string

async function registerWithCode(app: Hono<AppContext>, env: Env, body: { email: string; password: string; name?: string }, extra: { cookie?: string } = {}) {
  const real = globalThis.fetch
  let sentText = ''
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    sentText = (JSON.parse(String(init?.body)) as { text: string }).text
    return new Response(JSON.stringify({ id: 'mail-1' }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    const asked = await app.request(
      `${origin}/api/auth/register/send-code`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: body.email }) },
      env,
    )
    expect(asked.status).toBe(200)
    return await app.request(
      `${origin}/api/auth/register`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin, ...(extra.cookie ? { cookie: extra.cookie } : {}) },
        body: JSON.stringify({ ...body, code: codeOf(sentText) }),
      },
      env,
    )
  } finally {
    globalThis.fetch = real
  }
}

test('an account is created, signs in and keeps its data', async () => {
  const { sqlite, db, env, app } = setup()
  await ensureSchema(db)
  const register = await registerWithCode(app, env, { email: ' Rakoto@Gmail.com ', password: 'motdepasse123', name: 'Rakoto' })
  expect(register.status).toBe(201)
  expect(cookieOf(register)).toStartWith('cap_session=')

  const row = sqlite.query(`SELECT email, name, password_hash FROM accounts`).get() as { email: string; name: string; password_hash: string }
  expect(row.email).toBe('rakoto@gmail.com')
  expect(row.name).toBe('Rakoto')
  expect(row.password_hash.startsWith('pbkdf2-sha256$')).toBe(true)
  expect(row.password_hash).not.toContain('motdepasse123')
  expect(await register.text()).not.toContain('pbkdf2')

  // The session cookie resolves to the account, with its own workspace id.
  const me = await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: cookieOf(register) } }))
  expect(me?.email).toBe('rakoto@gmail.com')
  expect(me?.sub).toHaveLength(36)

  // Same address twice is refused, already at the code step.
  const again = await app.request(
    `${origin}/api/auth/register/send-code`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@gmail.com' }) },
    env,
  )
  expect(again.status).toBe(409)

  // Wrong password, then the right one.
  const wrong = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@gmail.com', password: 'mauvais-mot-de-passe' }) },
    env,
  )
  expect(wrong.status).toBe(401)
  const login = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'rakoto@gmail.com', password: 'motdepasse123' }) },
    env,
  )
  expect(login.status).toBe(200)
  expect(cookieOf(login)).toStartWith('cap_session=')

  // A session cookie of a deleted account leads to no identity.
  expect(await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: 'cap_session=forged' } }))).toBeNull()
})

test('register refuses an address that is not a Gmail address', async () => {
  const { sqlite, db, env, app } = setup()
  await ensureSchema(db)
  for (const email of ['rakoto@exemple.mg', 'rakoto@yahoo.com', 'rakoto@gmail.com.evil.example', 'gmail.com@exemple.mg']) {
    const refused = await app.request(
      `${origin}/api/auth/register`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email, password: 'motdepasse123' }) },
      env,
    )
    expect(refused.status).toBe(400)
    expect(await refused.text()).toContain('@gmail.com')
  }
  expect(sqlite.query(`SELECT id FROM accounts`).get()).toBeNull()
  const accepted = await registerWithCode(app, env, { email: ' Rakoto@Gmail.com ', password: 'motdepasse123' })
  expect(accepted.status).toBe(201)
})

test('too many wrong passwords are refused for a while', async () => {
  const { db, env, app } = setup()
  await ensureSchema(db)
  await registerWithCode(app, env, { email: 'throttle@gmail.com', password: 'motdepasse123' })
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const attempt = await app.request(
      `${origin}/api/auth/login`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'throttle@gmail.com', password: 'faux' }) },
      env,
    )
    expect(attempt.status).toBe(401)
  }
  const blocked = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'throttle@gmail.com', password: 'motdepasse123' }) },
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

  const response = await registerWithCode(app, env, { email: 'nouveau@gmail.com', password: 'motdepasse123' }, { cookie: `cap_demo=${demoId}` })
  expect(response.status).toBe(201)
  const accountId = (await accountFromRequest(env, new Request(`${origin}/api/me`, { headers: { cookie: cookieOf(response) } })))?.sub
  expect(accountId).toBeTruthy()
  expect((sqlite.query(`SELECT owner_sub FROM transactions WHERE id = 't1'`).get() as { owner_sub: string }).owner_sub).toBe(accountId)
  expect(sqlite.query(`SELECT owner_sub FROM workspaces WHERE owner_sub LIKE 'demo:%'`).get()).toBeNull()

  const foreign = await app.request(
    `${origin}/api/auth/login`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ email: 'nouveau@gmail.com', password: 'motdepasse123' }) },
    env,
  )
  expect(foreign.status).toBe(403)
})

test('register needs the code sent to the address, and a wrong code creates nothing', async () => {
  const { sqlite, db, env, app } = setup()
  await ensureSchema(db)
  // No code asked: refused, and no account.
  const noCode = await app.request(
    `${origin}/api/auth/register`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'sanscode@gmail.com', password: 'motdepasse123', code: '123456' }) },
    env,
  )
  expect(noCode.status).toBe(400)
  expect(sqlite.query(`SELECT id FROM accounts`).get()).toBeNull()

  // Ask for a code, then try a wrong one: refused, still no account.
  const real = globalThis.fetch
  let sentText = ''
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    sentText = (JSON.parse(String(init?.body)) as { text: string }).text
    return new Response(JSON.stringify({ id: 'mail-1' }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    const asked = await app.request(
      `${origin}/api/auth/register/send-code`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'avec.code@gmail.com' }) },
      env,
    )
    expect(asked.status).toBe(200)
    const good = codeOf(sentText)
    const wrong = good === '000000' ? '111111' : '000000'
    const refused = await app.request(
      `${origin}/api/auth/register`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'avec.code@gmail.com', password: 'motdepasse123', code: wrong }) },
      env,
    )
    expect(refused.status).toBe(400)
    expect(sqlite.query(`SELECT id FROM accounts`).get()).toBeNull()
    // The stored value is a hash, never the code itself.
    const stored = sqlite.query(`SELECT code_hash FROM email_verifications`).get() as { code_hash: string }
    expect(stored.code_hash).not.toBe(good)
    // The right code then creates the account.
    const accepted = await app.request(
      `${origin}/api/auth/register`,
      { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'avec.code@gmail.com', password: 'motdepasse123', code: good }) },
      env,
    )
    expect(accepted.status).toBe(201)
    // The code is single-use: the pending row is gone.
    expect(sqlite.query(`SELECT email FROM email_verifications`).get()).toBeNull()
  } finally {
    globalThis.fetch = real
  }
})
