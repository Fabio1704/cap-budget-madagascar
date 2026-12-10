import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import {
  appOrigin,
  authMode,
  currentUser,
  getAuth,
  requireUser,
} from '../src/worker/auth'
import type { AppContext, Env } from '../src/worker/env'

const request = new Request('http://localhost:5173/')

test('only an entirely unconfigured loopback preview gets a development user', async () => {
  expect(authMode({}, request)).toBe('development')
  expect(await currentUser({}, request)).toMatchObject({ sub: 'dev-user' })
  expect(authMode({}, new Request('https://app.example.test/'))).toBe('off')
  for (const env of [
    { APP_ORIGIN: 'https://app.example.test' },
    { FREEBUFF_CLIENT_ID: 'test-client' },
  ]) {
    expect(authMode(env, request)).toBe('off')
    expect(await currentUser(env, request)).toBeNull()
    expect(getAuth(env)).toBeNull()
  }
})

test('configured auth uses the canonical origin and reuses its SDK instance', () => {
  const env = {
    FREEBUFF_CLIENT_ID: 'test-client',
    APP_ORIGIN: 'https://app.example.test',
  }
  expect(appOrigin(env, new Request('https://other.example/'))).toBe(
    'https://app.example.test',
  )
  expect(getAuth(env)).toBe(getAuth(env))
  expect(appOrigin({}, new Request('https://other.example/'))).toBeNull()
})

test('anonymous visitors get a private demo workspace and foreign origins are refused', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))
  const anonymous = await app.request(
    'https://app.example.test/private',
    {},
    {} as Env,
  )
  expect(anonymous.status).toBe(200)
  expect(anonymous.headers.get('Cache-Control')).toBe('private, no-store')
  expect(anonymous.headers.get('Set-Cookie')).toContain('cap_demo=')
  const first = (await anonymous.json()) as { user: string }
  expect(first.user).toStartWith('demo:')

  // The same cookie keeps the same demo workspace.
  const cookie = (anonymous.headers.get('Set-Cookie') ?? '').split(';')[0]
  const returning = await app.request('https://app.example.test/private', { headers: { cookie } }, {} as Env)
  expect(await returning.json()).toEqual({ user: first.user })

  for (const origin of ['https://foreign.example', '']) {
    const response = await app.request(
      'http://localhost:5173/private',
      { method: 'POST', headers: { Origin: origin } },
      {} as Env,
    )
    expect(response.status).toBe(403)
  }
  const own = await app.request(
    'http://localhost:5173/private',
    { method: 'POST', headers: { Origin: 'http://localhost:5173' } },
    {} as Env,
  )
  expect(own.status).toBe(200)
})

test('the site also accepts a second domain, such as a custom domain', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))
  const env = {
    FREEBUFF_CLIENT_ID: 'test-client',
    APP_ORIGIN: 'https://cap.freebuff.site',
  } as Env

  const custom = await app.request(
    'https://cap.mg/private',
    { method: 'POST', headers: { Origin: 'https://cap.mg' } },
    env,
  )
  expect(custom.status).toBe(200)

  const foreign = await app.request(
    'https://cap.mg/private',
    { method: 'POST', headers: { Origin: 'https://evil.example' } },
    env,
  )
  expect(foreign.status).toBe(403)
})
