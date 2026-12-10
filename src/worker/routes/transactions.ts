import { Hono } from 'hono'

import { privateJson } from '../auth'
import { TRANSACTION_SELECT, id, mapTransaction, nextMonth, now } from '../db'
import type { AppContext } from '../env'

export const transactions = new Hono<AppContext>()

transactions.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const q = (c.req.query('q') ?? '').trim()
  const kind = c.req.query('kind')
  const categoryId = c.req.query('categoryId')
  const month = c.req.query('month')

  const where: string[] = ['t.owner_sub = ?']
  const binds: unknown[] = [owner]
  if (q) {
    const like = `%${q.replace(/[%_]/g, '')}%`
    where.push(`(t.label LIKE ? OR t.note LIKE ? OR c.name LIKE ?)`)
    binds.push(like, like, like)
  }
  if (kind === 'expense' || kind === 'income') {
    where.push('t.kind = ?')
    binds.push(kind)
  }
  if (categoryId) {
    where.push('t.category_id = ?')
    binds.push(categoryId)
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    where.push('t.date >= ? AND t.date < ?')
    binds.push(`${month}-01`, nextMonth(month))
  }
  const clause = where.join(' AND ')

  const [rows, totals] = await db.batch([
    db.prepare(`${TRANSACTION_SELECT} WHERE ${clause} ORDER BY t.date DESC, t.created_at DESC LIMIT 500`).bind(...binds),
    db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN t.kind = 'expense' THEN t.amount ELSE 0 END), 0) AS expense,
           COALESCE(SUM(CASE WHEN t.kind = 'income' THEN t.amount ELSE 0 END), 0) AS income
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub
         WHERE ${clause}`,
      )
      .bind(...binds),
  ])

  const sum = totals.results[0] as { expense: number; income: number }
  return privateJson(c, {
    items: (rows.results as Record<string, unknown>[]).map(mapTransaction),
    totals: { expense: Number(sum?.expense ?? 0), income: Number(sum?.income ?? 0) },
  })
})

type TransactionInput = {
  label?: string
  amount?: number
  kind?: string
  categoryId?: string | null
  date?: string
  note?: string | null
}

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

function clean(input: TransactionInput, existing?: Record<string, unknown>) {
  const label = (input.label ?? (existing?.label as string | undefined))?.trim().slice(0, 120)
  const rawAmount = input.amount ?? existing?.amount ?? 0
  const kind = input.kind ?? (existing?.kind as string | undefined) ?? 'expense'
  const categoryId = input.categoryId === undefined ? ((existing?.category_id as string | null) ?? null) : input.categoryId || null
  const rawDate = input.date ?? (existing?.date as string | undefined)
  const note = input.note === undefined ? ((existing?.note as string | null) ?? null) : input.note?.trim().slice(0, 400) || null
  return {
    label,
    amount: Math.max(0, Math.round(Number(rawAmount) || 0)),
    kind: kind === 'income' ? ('income' as const) : ('expense' as const),
    categoryId,
    date: isDate(rawDate) ? rawDate : new Date().toISOString().slice(0, 10),
    note,
  }
}

transactions.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const body = clean(await c.req.json<TransactionInput>())
  if (!body.label) return c.json({ error: 'Le libellé est obligatoire.' }, 400)
  if (!body.amount) return c.json({ error: 'Le montant doit être supérieur à zéro.' }, 400)
  const transactionId = id()
  const t = now()
  await db
    .prepare(
      `INSERT INTO transactions (id, owner_sub, label, amount, kind, category_id, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(transactionId, owner, body.label, body.amount, body.kind, body.categoryId, body.date, body.note, t, t)
    .run()
  const row = await db.prepare(`${TRANSACTION_SELECT} WHERE t.owner_sub = ? AND t.id = ?`).bind(owner, transactionId).first()
  return privateJson(c, { transaction: mapTransaction(row as Record<string, unknown>) }, 201)
})

transactions.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const transactionId = c.req.param('id')
  const input = await c.req.json<TransactionInput>()
  const existing = await db.prepare(`SELECT * FROM transactions WHERE owner_sub = ? AND id = ?`).bind(owner, transactionId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Transaction introuvable.' }, 404)
  const body = clean(input, existing)
  if (!body.label) return c.json({ error: 'Le libellé est obligatoire.' }, 400)
  if (!body.amount) return c.json({ error: 'Le montant doit être supérieur à zéro.' }, 400)
  await db
    .prepare(
      `UPDATE transactions SET label = ?, amount = ?, kind = ?, category_id = ?, date = ?, note = ?, updated_at = ?
       WHERE owner_sub = ? AND id = ?`,
    )
    .bind(body.label, body.amount, body.kind, body.categoryId, body.date, body.note, now(), owner, transactionId)
    .run()
  const row = await db.prepare(`${TRANSACTION_SELECT} WHERE t.owner_sub = ? AND t.id = ?`).bind(owner, transactionId).first()
  return privateJson(c, { transaction: mapTransaction(row as Record<string, unknown>) })
})

transactions.delete('/:id', async (c) => {
  await c.get('db').prepare(`DELETE FROM transactions WHERE owner_sub = ? AND id = ?`).bind(c.get('user').sub, c.req.param('id')).run()
  return privateJson(c, { ok: true })
})
