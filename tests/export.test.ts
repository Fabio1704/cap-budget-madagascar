import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import { ensureSchema } from '../src/worker/db'
import type { AppContext, Env } from '../src/worker/env'
import { workspace } from '../src/worker/routes/workspace'
import { memoryDb } from './support/d1'

// The export route only needs an identity and a database: the real app adds
// them in requireUser, which is tested in auth.test.ts.
function appFor(db: D1Database, owner: string) {
  const app = new Hono<AppContext>()
  app.use('*', async (c, next) => {
    c.set('db', db)
    c.set('authKind', 'account')
    c.set('user', { sub: owner, name: 'Rakoto', email: 'rakoto@exemple.mg', email_verified: true })
    await next()
  })
  app.route('/', workspace)
  return app
}

function seed(sqlite: ReturnType<typeof memoryDb>['sqlite'], owner: string) {
  const categoryId = `${owner}-c1`
  sqlite.query(`INSERT INTO workspaces (owner_sub, name, created_at) VALUES (?, 'Mon budget', 1)`).run(owner)
  sqlite
    .query(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, 'Alimentation', 24, 350000, 1, 1)`)
    .run(categoryId, owner)
  sqlite
    .query(`INSERT INTO transactions (id, owner_sub, label, amount, kind, category_id, date, created_at, updated_at) VALUES (?, ?, 'Courses', 50000, 'expense', ?, '2026-12-02', 1, 1)`)
    .run(`${owner}-t1`, owner, categoryId)
  sqlite
    .query(`INSERT INTO goals (id, owner_sub, name, target, saved, hue, created_at, updated_at) VALUES (?, ?, 'Vacances', 4000000, 2300000, 200, 1, 1)`)
    .run(`${owner}-g1`, owner)
}

test('the export file holds the whole space of the visitor, and nothing else', async () => {
  const { sqlite, db } = memoryDb()
  await ensureSchema(db)
  seed(sqlite, 'owner-1')
  seed(sqlite, 'owner-2')
  // A password hash sits next to the account: it must never reach the file.
  sqlite
    .query(`INSERT INTO accounts (id, email, name, password_hash, created_at, updated_at) VALUES ('owner-1', 'rakoto@exemple.mg', 'Rakoto', 'pbkdf2-sha256$100000$secret$secret', 1, 1)`)
    .run()

  const response = await appFor(db, 'owner-1').request('/export', { method: 'GET' }, {} as Env)
  expect(response.status).toBe(200)
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  expect(response.headers.get('Content-Disposition')).toContain('cap-sauvegarde-')

  const body = (await response.json()) as {
    format: string
    version: number
    account: { email: string | null }
    workspace: { name: string } | null
    categories: { name: string; budget: number }[]
    transactions: { label: string; amount: number; kind: string }[]
    goals: { name: string; saved: number }[]
  }
  expect(body.format).toBe('cap-backup')
  expect(body.version).toBe(1)
  expect(body.account.email).toBe('rakoto@exemple.mg')
  expect(body.workspace?.name).toBe('Mon budget')
  expect(body.categories.map((category) => category.name)).toEqual(['Alimentation'])
  expect(body.categories[0].budget).toBe(350000)
  expect(body.transactions).toHaveLength(1)
  expect(body.transactions[0]).toMatchObject({ label: 'Courses', amount: 50000, kind: 'expense' })
  expect(body.goals).toHaveLength(1)
  expect(body.goals[0].saved).toBe(2300000)
  expect(JSON.stringify(body)).not.toContain('pbkdf2')
})
