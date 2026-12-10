import { Hono } from 'hono'

import { privateJson } from '../auth'
import { ensureStarterCategories } from '../seed'
import { id, mapCategory, monthKey, nextMonth, now } from '../db'
import type { AppContext } from '../env'

export const categories = new Hono<AppContext>()

function monthOf(value: string | undefined): string {
  return value && /^\d{4}-\d{2}$/.test(value) ? value : monthKey()
}

categories.get('/', async (c) => {
  await ensureStarterCategories(c.get('db'), c.get('user').sub)
  const month = monthOf(c.req.query('month'))
  const start = `${month}-01`
  const end = nextMonth(month)
  const rows = await c
    .get('db')
    .prepare(
      `SELECT c.*, COALESCE(SUM(CASE WHEN t.kind = 'expense' THEN t.amount ELSE 0 END), 0) AS spent
       FROM categories c
       LEFT JOIN transactions t ON t.category_id = c.id AND t.owner_sub = c.owner_sub AND t.date >= ? AND t.date < ?
       WHERE c.owner_sub = ?
       GROUP BY c.id
       ORDER BY c.name`,
    )
    .bind(start, end, c.get('user').sub)
    .all()
  return privateJson(c, { items: (rows.results as Record<string, unknown>[]).map(mapCategory), month })
})

type CategoryInput = { name?: string; hue?: number; budget?: number }

function clean(input: CategoryInput, existing?: Record<string, unknown>) {
  const name = (input.name ?? (existing?.name as string | undefined))?.trim().slice(0, 60)
  const budget = Math.max(0, Math.round(Number(input.budget ?? existing?.budget ?? 0) || 0))
  const hue = Math.min(359, Math.max(0, Math.round(Number(input.hue ?? existing?.hue ?? 220) || 0)))
  return { name, budget, hue }
}

// Remet les budgets de toutes les catégories à zéro. Les catégories restent.
categories.post('/budgets/reset', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const changed = await db
    .prepare(`UPDATE categories SET budget = 0, updated_at = ? WHERE owner_sub = ? AND budget > 0`)
    .bind(now(), owner)
    .run()
  return privateJson(c, { ok: true, changed: Number(changed.meta.changes ?? 0) })
})

categories.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const body = clean(await c.req.json<CategoryInput>())
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  const categoryId = id()
  const t = now()
  await db
    .prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(categoryId, owner, body.name, body.hue, body.budget, t, t)
    .run()
  return privateJson(c, { category: { id: categoryId, ...body, createdAt: t, updatedAt: t, spent: 0 } }, 201)
})

categories.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const categoryId = c.req.param('id')
  const input = await c.req.json<CategoryInput>()
  const existing = await db.prepare(`SELECT * FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Catégorie introuvable.' }, 404)
  const body = clean(input, existing)
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  await db
    .prepare(`UPDATE categories SET name = ?, hue = ?, budget = ?, updated_at = ? WHERE owner_sub = ? AND id = ?`)
    .bind(body.name, body.hue, body.budget, now(), owner, categoryId)
    .run()
  return privateJson(c, { ok: true })
})

categories.delete('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const categoryId = c.req.param('id')
  await db.batch([
    db.prepare(`UPDATE transactions SET category_id = NULL WHERE owner_sub = ? AND category_id = ?`).bind(owner, categoryId),
    db.prepare(`DELETE FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId),
  ])
  return privateJson(c, { ok: true })
})
