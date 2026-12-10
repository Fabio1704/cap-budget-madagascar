import { Hono } from 'hono'

import { privateJson } from '../auth'
import { hueFor, id, mapGoal, now } from '../db'
import type { AppContext } from '../env'
import { pool } from '../postgres'

// Les objectifs d'épargne vivent dans Prisma Postgres, pas dans D1 : voir
// db/migrations/001_goals.sql. Les valeurs passent toujours par des paramètres
// ($1, $2...) pour ne jamais coller de texte dans le SQL.
export const goals = new Hono<AppContext>()

const COLUMNS = `id, name, target, saved, target_date, hue, note, created_at, updated_at`

type Row = Record<string, unknown>

goals.get('/', async (c) => {
  const { rows } = await pool().query<Row>(
    `SELECT ${COLUMNS} FROM goals WHERE owner_sub = $1 ORDER BY created_at ASC`,
    [c.get('user').sub],
  )
  return privateJson(c, { items: rows.map((row) => mapGoal(row)) })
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
  const body = clean(await c.req.json<GoalInput>())
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  if (!body.target) return c.json({ error: 'Le montant cible doit être supérieur à zéro.' }, 400)
  const goalId = id()
  const t = now()
  const { rows } = await pool().query<Row>(
    `INSERT INTO goals (id, owner_sub, name, target, saved, target_date, hue, note, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING ${COLUMNS}`,
    [goalId, c.get('user').sub, body.name, body.target, body.saved, body.targetDate, hueFor(body.name), body.note, t, t],
  )
  return privateJson(c, { goal: mapGoal(rows[0]) }, 201)
})

goals.patch('/:id', async (c) => {
  const owner = c.get('user').sub
  const goalId = c.req.param('id')
  const input = await c.req.json<GoalInput>()
  const found = await pool().query<Row>(`SELECT ${COLUMNS} FROM goals WHERE owner_sub = $1 AND id = $2`, [owner, goalId])
  const existing = found.rows[0]
  if (!existing) return c.json({ error: 'Objectif introuvable.' }, 404)
  const body = clean(input, existing)
  if (!body.name) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  if (!body.target) return c.json({ error: 'Le montant cible doit être supérieur à zéro.' }, 400)
  const { rows } = await pool().query<Row>(
    `UPDATE goals SET name = $1, target = $2, saved = $3, target_date = $4, note = $5, updated_at = $6
     WHERE owner_sub = $7 AND id = $8
     RETURNING ${COLUMNS}`,
    [body.name, body.target, body.saved, body.targetDate, body.note, now(), owner, goalId],
  )
  return privateJson(c, { goal: mapGoal(rows[0]) })
})

goals.delete('/:id', async (c) => {
  await pool().query(`DELETE FROM goals WHERE owner_sub = $1 AND id = $2`, [c.get('user').sub, c.req.param('id')])
  return privateJson(c, { ok: true })
})
