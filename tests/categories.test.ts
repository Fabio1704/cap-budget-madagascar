import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import { ensureSchema } from '../src/worker/db'
import type { AppContext, Env } from '../src/worker/env'
import { categories as categoriesRoutes } from '../src/worker/routes/categories'
import { memoryDb } from './support/d1'

const origin = 'http://localhost:5173'

// The route only trusts the session owner, so the test mounts it behind the
// same kind of middleware the real Worker uses.
function setup(owner: string) {
  const { sqlite, db } = memoryDb()
  const env = { DB: db } as unknown as Env
  const app = new Hono<AppContext>()
  app.use(async (c, next) => {
    c.set('user', { sub: owner, name: 'Test', email: 'test@exemple.mg' })
    c.set('db', env.DB)
    await next()
  })
  app.route('/api/categories', categoriesRoutes)
  return { sqlite, db, env, app }
}

async function seedBudgets(sqlite: ReturnType<typeof memoryDb>['sqlite'], owner: string) {
  const insert = sqlite.prepare(
    `INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)`,
  )
  insert.run('c1', owner, 'Alimentation', 24, 350000)
  insert.run('c2', owner, 'Logement', 220, 550000)
  insert.run('c3', owner, 'Impôts', 260, 0)
  const other = 'autre-espace'
  insert.run('c4', other, 'Transport', 258, 250000)
}

test('resetting budgets zeroes every category of the space and nothing else', async () => {
  const owner = 'proprietaire'
  const { sqlite, db, env, app } = setup(owner)
  await ensureSchema(db)
  await seedBudgets(sqlite, owner)

  const response = await app.request(
    `${origin}/api/categories/budgets/reset`,
    { method: 'POST', headers: { origin } },
    env,
  )
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ ok: true, changed: 2 })

  const rows = sqlite.query(`SELECT name, budget FROM categories ORDER BY name`).all() as Array<{ name: string; budget: number }>
  expect(rows).toEqual([
    { name: 'Alimentation', budget: 0 },
    { name: 'Impôts', budget: 0 },
    { name: 'Logement', budget: 0 },
    { name: 'Transport', budget: 250000 },
  ])

  // A second call changes nothing.
  const again = await app.request(
    `${origin}/api/categories/budgets/reset`,
    { method: 'POST', headers: { origin } },
    env,
  )
  expect(await again.json()).toMatchObject({ ok: true, changed: 0 })
})
