import { Hono } from 'hono'

import { isMutationAllowed, privateJson } from '../auth'
import { isDemoSub } from '../auth'
import { id, mapGoal, now } from '../db'
import type { AppContext } from '../env'
import { hueFor } from '../db'

export const goals = new Hono<AppContext>()

goals.get('/', async (c) => {
  const owner = c.get('user').sub
  const db = c.get('db')
  const result = await db.prepare(`SELECT * FROM goals WHERE owner_sub = ? ORDER BY created_at ASC`).bind(owner).all()
  return privateJson(c, { items: (result.results as Record<string, unknown>[]).map(mapGoal) })
})

goals.post('/', async (c) => {
  if (!isMutationAllowed(c.env, c.req.raw)) return c.json({ error: 'Cross-origin request refused.' }, 403)
  const body = await c.req.json<{ name?: string; note?: string | null; target?: number; saved?: number; monthly?: number | null; targetDate?: string | null; hue?: number }>().catch(() => ({}))
  const name = body.name?.trim().slice(0, 80)
  const target = Math.round(Number(body.target))
  if (!name || !Number.isFinite(target) || target <= 0) return c.json({ error: 'Nom et montant cible valides requis.' }, 400)
  const saved = Math.max(0, Math.round(Number(body.saved ?? 0) || 0))
  const t = now()
  const goalId = id()
  await c.get('db')
    .prepare(`INSERT INTO goals (id, owner_sub, name, target, saved, monthly, target_date, hue, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(goalId, c.get('user').sub, name, target, saved, body.monthly == null ? null : Math.max(0, Math.round(Number(body.monthly)) || 0), body.targetDate ?? null, typeof body.hue === 'number' ? body.hue : hueFor(name), body.note ?? null, t, t)
    .run()
  return privateJson(c, { ok: true, id: goalId }, 201)
})

goals.patch('/:id', async (c) => {
  if (!isMutationAllowed(c.env, c.req.raw)) return c.json({ error: 'Cross-origin request refused.' }, 403)
  const body = await c.req.json<{ name?: string; note?: string | null; target?: number; saved?: number; monthly?: number | null; targetDate?: string | null; hue?: number }>().catch(() => null)
  if (!body) return c.json({ error: 'JSON invalide.' }, 400)
  const sets: string[] = ['updated_at = ?']
  const args: unknown[] = [now()]
  if (body.name !== undefined) sets.push('name = ?'), args.push(body.name.trim().slice(0, 80))
  if (body.note !== undefined) sets.push('note = ?'), args.push(body.note)
  if (body.target !== undefined) sets.push('target = ?'), args.push(Math.round(Number(body.target)))
  if (body.saved !== undefined) sets.push('saved = ?'), args.push(Math.max(0, Math.round(Number(body.saved)) || 0))
  if (body.monthly !== undefined) sets.push('monthly = ?'), args.push(body.monthly == null ? null : Math.max(0, Math.round(Number(body.monthly)) || 0))
  if (body.targetDate !== undefined) sets.push('target_date = ?'), args.push(body.targetDate)
  if (body.hue !== undefined && typeof body.hue === 'number') sets.push('hue = ?'), args.push(body.hue)
  const owner = c.get('user').sub
  const id = c.req.param('id')
  await c.get('db').prepare(`UPDATE goals SET ${sets.join(', ')} WHERE id = ? AND owner_sub = ?`).bind(...args, id, owner).run()
  return privateJson(c, { ok: true })
})

goals.delete('/:id', async (c) => {
  if (!isMutationAllowed(c.env, c.req.raw)) return c.json({ error: 'Cross-origin request refused.' }, 403)
  const owner = c.get('user').sub
  const id = c.req.param('id')
  // Goals do not cascade: anyone who opened a goal mid-deletion could steal its id.
  await c.get('db').prepare(`DELETE FROM goals WHERE id = ? AND owner_sub = ?`).bind(id, owner).run()
  void isDemoSub
  return privateJson(c, { ok: true })
})
