import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import { ensureSchema } from '../src/worker/db'
import type { AppContext, Env } from '../src/worker/env'
import { accounts } from '../src/worker/routes/accounts'
import { memoryDb } from './support/d1'

const origin = 'http://localhost:5173'

function setup(mail = true, provider: 'resend' | 'brevo' = 'resend') {
  const { sqlite, db } = memoryDb()
  const env = {
    DB: db,
    RESEND_API_KEY: mail && provider === 'resend' ? 'test-key' : undefined,
    BREVO_API_KEY: mail && provider === 'brevo' ? 'brevo-key' : undefined,
    MAIL_FROM: mail && provider === 'brevo' ? 'Cap <moi@exemple.mg>' : undefined,
  } as unknown as Env
  const app = new Hono<AppContext>()
  app.route('/api/auth', accounts)
  return { sqlite, db, env, app }
}

const post = (app: Hono<AppContext>, env: Env, path: string, body: unknown, extra: { origin?: string } = {}) =>
  app.request(
    `${origin}/api/auth/${path}`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin: extra.origin ?? origin }, body: JSON.stringify(body) },
    env,
  )

/** Replaces global fetch, records the sent mails, and returns a restore function. */
function stubMail() {
  const real = globalThis.fetch
  const mails: { to: string[]; subject: string; text: string }[] = []
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    mails.push(JSON.parse(String(init?.body)) as { to: string[]; subject: string; text: string })
    return new Response(JSON.stringify({ id: 'mail-1' }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  return { mails, restore: () => void (globalThis.fetch = real) }
}

test('the reset page explains that e-mail is not configured', async () => {
  const { db, env, app } = setup(false)
  await ensureSchema(db)
  const refused = await post(app, env, 'forgot', { email: 'rakoto@exemple.mg' })
  expect(refused.status).toBe(503)
})

test('an e-mail with a link changes the password, once', async () => {
  const { db, env, app } = setup()
  await ensureSchema(db)
  const register = await post(app, env, 'register', { email: 'rakoto@exemple.mg', password: 'ancienmotdepasse' })
  expect(register.status).toBe(201)
  const stub = stubMail()
  try {
    const unknown = await post(app, env, 'forgot', { email: 'inconnu@exemple.mg' })
    expect(unknown.status).toBe(200)
    expect(stub.mails.length).toBe(0)

    const asked = await post(app, env, 'forgot', { email: 'rakoto@exemple.mg' })
    expect(asked.status).toBe(200)
    expect(stub.mails.length).toBe(1)
    expect(stub.mails[0].to).toEqual(['rakoto@exemple.mg'])
    const link = /mot-de-passe-oublie\?token=([\w-]+)/.exec(stub.mails[0].text)?.[1]
    expect(link).toBeTruthy()
    // The link token is never stored as is.
    const stored = db.prepare(`SELECT id FROM password_resets`).first<{ id: string }>()
    expect(stored?.id).not.toBe(link as string)

    const short = await post(app, env, 'reset', { token: link, password: 'court' })
    expect(short.status).toBe(400)

    const reset = await post(app, env, 'reset', { token: link, password: 'nouveaumotdepasse' })
    expect(reset.status).toBe(200)

    const sessions = db.prepare(`SELECT COUNT(*) AS n FROM sessions`).first<{ n: number }>()
    expect(Number(sessions?.n ?? 0)).toBe(0)

    const oldPassword = await post(app, env, 'login', { email: 'rakoto@exemple.mg', password: 'ancienmotdepasse' })
    expect(oldPassword.status).toBe(401)
    const newPassword = await post(app, env, 'login', { email: 'rakoto@exemple.mg', password: 'nouveaumotdepasse' })
    expect(newPassword.status).toBe(200)

    const reused = await post(app, env, 'reset', { token: link, password: 'encoreunautre' })
    expect(reused.status).toBe(400)
  } finally {
    stub.restore()
  }

  const foreign = await post(app, env, 'forgot', { email: 'rakoto@exemple.mg' }, { origin: 'https://evil.example' })
  expect(foreign.status).toBe(403)
})

test('with a Brevo key the mail leaves by Brevo', async () => {
  const { db, env, app } = setup(true, 'brevo')
  await ensureSchema(db)
  await post(app, env, 'register', { email: 'rakoto@exemple.mg', password: 'ancienmotdepasse' })
  const real = globalThis.fetch
  const calls: { url: string; body: Record<string, unknown>; headers: Record<string, string> }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      headers: (init?.headers ?? {}) as Record<string, string>,
    })
    return new Response(JSON.stringify({ messageId: 'brevo-1' }), { status: 201 })
  }) as typeof fetch
  try {
    const asked = await post(app, env, 'forgot', { email: 'rakoto@exemple.mg' })
    expect(asked.status).toBe(200)
    expect(calls.length).toBe(1)
    expect(calls[0].url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(calls[0].headers['api-key']).toBe('brevo-key')
    expect(calls[0].body.sender).toEqual({ email: 'moi@exemple.mg', name: 'Cap' })
    expect(calls[0].body.to).toEqual([{ email: 'rakoto@exemple.mg' }])
  } finally {
    globalThis.fetch = real
  }
})

test('an expired link is refused', async () => {
  const { db, env, app } = setup()
  await ensureSchema(db)
  await post(app, env, 'register', { email: 'rakoto@exemple.mg', password: 'ancienmotdepasse' })
  const stub = stubMail()
  try {
    await post(app, env, 'forgot', { email: 'rakoto@exemple.mg' })
    const link = /mot-de-passe-oublie\?token=([\w-]+)/.exec(stub.mails[0].text)?.[1] as string
    db.prepare(`UPDATE password_resets SET expires_at = 1`).run()
    const expired = await post(app, env, 'reset', { token: link, password: 'nouveaumotdepasse' })
    expect(expired.status).toBe(400)
  } finally {
    stub.restore()
  }
})
