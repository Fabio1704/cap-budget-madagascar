import { Hono } from 'hono'

import { privateJson } from '../auth'
import { hueFor, id, mapGoal, now } from '../db'
import type { AppContext } from '../env'

export const goals = new Hono<AppContext>()

goals.get('/', async (c) => {
  const rows = await c
    .get('db')
    .prepare(`SELECT * FROM goals WHERE owner_sub = ? ORDER BY created_at ASC`)
    .bind(c.get('user').sub)
    .all()
  return privateJson(c, { items: (rows.results as Record<string, unknown>[]).map(mapGoal) })
})

type GoalInput = { name?: string; target?: number; saved?: number; targetDate?: string | null; note?: string | null }

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

function clean(input: GoalInput, existing?: Record<string, unknown>) {
  const name = (input.name ?? (existing?.name as string | undefined))?.trim().slice(0, 80)
  const target = Math.max(0, Math.round(Number(input.target ?? existing?.target ?? 0) || 0))
  const saved = Math.max(0, Math.round(Number(input.saved ?? existing?.saved ?? 0) || 0))
  const rawDate = input.targetDate === undefined ? (existing?.target_date as string | null | undefined) : input.targetDate
  const note = input.note === undefined ? ((existing?.note as string | null) ?? null) : input.note?.trim().slice(0, 400) || null
  return { name, target, saved, targetDate: isDate(rawDate) ? rawDate : null, note }
}

goals.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const body = clean(await c.req.json<GoalInput>())
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  if (!body.target) return c.json({ error: 'Le montant cible doit être supérieur à zéro.' }, 400)
  const goalId = id()
  const t = now()
  await db
    .prepare(`INSERT INTO goals (id, owner_sub, name, target, saved, target_date, hue, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(goalId, owner, body.name, body.target, body.saved, body.targetDate, hueFor(body.name), body.note, t, t)
    .run()
  const row = await db.prepare(`SELECT * FROM goals WHERE owner_sub = ? AND id = ?`).bind(owner, goalId).first()
  return privateJson(c, { goal: mapGoal(row as Record<string, unknown>) }, 201)
})

goals.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const goalId = c.req.param('id')
  const input = await c.req.json<GoalInput>()
  const existing = await db.prepare(`SELECT * FROM goals WHERE owner_sub = ? AND id = ?`).bind(owner, goalId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Objectif introuvable.' }, 404)
  const body = clean(input, existing)
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  if (!body.target) return c.json({ error: 'Le montant cible doit être supérieur à zéro.' }, 400)
  await db
    .prepare(`UPDATE goals SET name = ?, target = ?, saved = ?, target_date = ?, note = ?, updated_at = ? WHERE owner_sub = ? AND id = ?`)
    .bind(body.name, body.target, body.saved, body.targetDate, body.note, now(), owner, goalId)
    .run()
  const row = await db.prepare(`SELECT * FROM goals WHERE owner_sub = ? AND id = ?`).bind(owner, goalId).first()
  return privateJson(c, { goal: mapGoal(row as Record<string, unknown>) })
})

goals.delete('/:id', async (c) => {
  await c.get('db').prepare(`DELETE FROM goals WHERE owner_sub = ? AND id = ?`).bind(c.get('user').sub, c.req.param('id')).run()
  return privateJson(c, { ok: true })
})
