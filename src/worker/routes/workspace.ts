import { Hono } from 'hono'
import type { Context } from 'hono'

import { isDemoSub, privateJson } from '../auth'
import { TRANSACTION_SELECT, mapCategory, mapGoal, mapTransaction, monthKey, nextMonth, now } from '../db'
import type { AppContext } from '../env'
import { maybePurgeInactiveDemo, touchDemoWorkspace } from '../maintenance'
import { clearWorkspace, seedCategories, seedWorkspace } from '../seed'
import type { CashflowPoint, Me, Overview } from '../../shared/types'

export const workspace = new Hono<AppContext>()

function scheduleDemoSweep(c: Context<AppContext>) {
  const task = maybePurgeInactiveDemo(c.get('db')).catch((error) => console.error('demo sweep failed', error))
  try {
    c.executionCtx.waitUntil(task)
  } catch {
    // No ExecutionContext (tests, local calls): let it finish on its own.
    void task
  }
}

async function ensureWorkspace(db: D1Database, owner: string, name: string, seed: boolean) {
  const row = await db.prepare(`SELECT name, seeded_at FROM workspaces WHERE owner_sub = ?`).bind(owner).first<{ name: string; seeded_at: number | null }>()
  if (row) return row
  await db.prepare(`INSERT INTO workspaces (owner_sub, name, created_at) VALUES (?, ?, ?)`).bind(owner, name, now()).run()
  // Demo visitors start without transactions: the data they enter is their
  // real data. They still get starting budgets. An account gets sample data to
  // show what the app does.
  if (seed) {
    await seedWorkspace(db, owner)
    await db.prepare(`UPDATE workspaces SET seeded_at = ? WHERE owner_sub = ?`).bind(now(), owner).run()
  } else {
    await seedCategories(db, owner)
  }
  return { name, seeded_at: seed ? now() : null }
}

workspace.get('/me', async (c) => {
  const user = c.get('user')
  const db = c.get('db')
  const demo = isDemoSub(user.sub)
  // Every space starts empty, with starting budgets only. The data a person
  // enters is theirs; sample data is loaded only when they ask for it.
  const ws = await ensureWorkspace(db, user.sub, 'Mon budget', false)
  if (demo) {
    // Mark the space as used, then let a throttled sweep delete the spaces that
    // nobody opened for 30 days. The current visitor is never in that set.
    await touchDemoWorkspace(db, user.sub)
    scheduleDemoSweep(c)
  }
  const body: Me = {
    user: { sub: user.sub, name: user.name, email: user.email, picture: user.picture },
    workspace: { name: ws.name, seededAt: ws.seeded_at },
    capabilities: {
      database: true,
      auth: c.get('authKind'),
    },
  }
  return privateJson(c, body)
})

workspace.patch('/workspace', async (c) => {
  const { name } = await c.req.json<{ name?: string }>()
  const clean = name?.trim().slice(0, 60)
  if (!clean) return c.json({ error: 'Le nom est obligatoire.' }, 400)
  await c.get('db').prepare(`UPDATE workspaces SET name = ? WHERE owner_sub = ?`).bind(clean, c.get('user').sub).run()
  return privateJson(c, { ok: true })
})

workspace.post('/workspace/reset', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  await clearWorkspace(db, owner)
  await seedWorkspace(db, owner)
  await db.prepare(`UPDATE workspaces SET seeded_at = ? WHERE owner_sub = ?`).bind(now(), owner).run()
  return privateJson(c, { ok: true })
})

workspace.delete('/workspace/data', async (c) => {
  await clearWorkspace(c.get('db'), c.get('user').sub)
  return privateJson(c, { ok: true })
})

// A complete copy of one space, so the person keeps their data even if the
// site goes away. No password hash and no session token ever leaves the
// database: the file only holds what the person already sees on screen.
workspace.get('/export', async (c) => {
  const db = c.get('db')
  const user = c.get('user')
  const owner = user.sub
  const space = await db
    .prepare(`SELECT name, seeded_at, created_at FROM workspaces WHERE owner_sub = ?`)
    .bind(owner)
    .first<{ name: string; seeded_at: number | null; created_at: number }>()
  const categories = await db.prepare(`SELECT * FROM categories WHERE owner_sub = ? ORDER BY created_at ASC`).bind(owner).all()
  const transactions = await db.prepare(`SELECT * FROM transactions WHERE owner_sub = ? ORDER BY date ASC, created_at ASC`).bind(owner).all()
  const goals = await db.prepare(`SELECT * FROM goals WHERE owner_sub = ? ORDER BY created_at ASC`).bind(owner).all()
  const day = new Date().toISOString().slice(0, 10)
  const backup = {
    format: 'cap-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    account: { name: user.name ?? null, email: user.email ?? null },
    workspace: space ? { name: space.name, createdAt: space.created_at, seededAt: space.seeded_at } : null,
    categories: (categories.results as Record<string, unknown>[]).map(mapCategory),
    transactions: (transactions.results as Record<string, unknown>[]).map(mapTransaction),
    goals: (goals.results as Record<string, unknown>[]).map(mapGoal),
  }
  c.header('Content-Disposition', `attachment; filename="cap-sauvegarde-${day}.json"`)
  return privateJson(c, backup)
})

workspace.get('/overview', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const current = monthKey()
  const start = `${current}-01`
  const next = nextMonth(current)
  const lastStart = `${monthKey(-1)}-01`
  const sixStart = `${monthKey(-5)}-01`

  const [income, expense, expenseLast, incomeLast, categories, recent, goals, cashflow] = await db.batch([
    db.prepare(`SELECT COALESCE(SUM(amount),0) AS v FROM transactions WHERE owner_sub = ? AND kind = 'income' AND date >= ? AND date < ?`).bind(owner, start, next),
    db.prepare(`SELECT COALESCE(SUM(amount),0) AS v FROM transactions WHERE owner_sub = ? AND kind = 'expense' AND date >= ? AND date < ?`).bind(owner, start, next),
    db.prepare(`SELECT COALESCE(SUM(amount),0) AS v FROM transactions WHERE owner_sub = ? AND kind = 'expense' AND date >= ? AND date < ?`).bind(owner, lastStart, start),
    db.prepare(`SELECT COALESCE(SUM(amount),0) AS v FROM transactions WHERE owner_sub = ? AND kind = 'income' AND date >= ? AND date < ?`).bind(owner, lastStart, start),
    db
      .prepare(
        `SELECT c.*, COALESCE(SUM(CASE WHEN t.kind = 'expense' THEN t.amount ELSE 0 END), 0) AS spent
         FROM categories c
         LEFT JOIN transactions t ON t.category_id = c.id AND t.owner_sub = c.owner_sub AND t.date >= ? AND t.date < ?
         WHERE c.owner_sub = ?
         GROUP BY c.id`,
      )
      .bind(start, next, owner),
    db.prepare(`${TRANSACTION_SELECT} WHERE t.owner_sub = ? AND t.date < ? ORDER BY t.date DESC, t.created_at DESC LIMIT 6`).bind(owner, next),
    db.prepare(`SELECT * FROM goals WHERE owner_sub = ? ORDER BY created_at ASC`).bind(owner),
    db
      .prepare(
        `SELECT substr(date, 1, 7) AS ym, kind, COALESCE(SUM(amount),0) AS v FROM transactions
         WHERE owner_sub = ? AND date >= ? AND date < ? GROUP BY ym, kind`,
      )
      .bind(owner, sixStart, next),
  ])

  const num = (result: D1Result, key = 'v') => Number((result.results[0] as Record<string, unknown> | undefined)?.[key] ?? 0)
  const incomeMonth = num(income)
  const expenseMonth = num(expense)
  const expensePrev = num(expenseLast)
  const incomePrev = num(incomeLast)
  const savings = incomeMonth - expenseMonth

  const cashRows = cashflow.results as { ym: string; kind: string; v: number }[]
  const cashByMonth = new Map<string, CashflowPoint>()
  const [year, monthNumber] = current.split('-').map(Number)
  const points: CashflowPoint[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(year, monthNumber - 1 - i, 1))
    const key = d.toISOString().slice(0, 7)
    const point: CashflowPoint = {
      label: new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }).format(d).replace('.', ''),
      income: 0,
      expense: 0,
    }
    cashByMonth.set(key, point)
    points.push(point)
  }
  for (const row of cashRows) {
    const point = cashByMonth.get(row.ym)
    if (!point) continue
    if (row.kind === 'income') point.income = Number(row.v)
    else point.expense = Number(row.v)
  }

  const categoriesList = (categories.results as Record<string, unknown>[])
    .map(mapCategory)
    .filter((category) => (category.spent ?? 0) > 0 || category.budget > 0)
  const goalsList = (goals.results as Record<string, unknown>[]).map(mapGoal)

  const body: Overview = {
    kpis: {
      income: incomeMonth,
      expense: expenseMonth,
      expenseLast: expensePrev,
      savings,
      savingsLast: incomePrev - expensePrev,
      savingsRate: incomeMonth > 0 ? savings / incomeMonth : 0,
    },
    cashflow: points,
    categories: categoriesList.map((category) => ({
      id: category.id,
      name: category.name,
      hue: category.hue,
      budget: category.budget,
      spent: category.spent ?? 0,
    })),
    recentTransactions: (recent.results as Record<string, unknown>[]).map(mapTransaction),
    goals: goalsList,
    totals: {
      saved: goalsList.reduce((sum, goal) => sum + goal.saved, 0),
      target: goalsList.reduce((sum, goal) => sum + goal.target, 0),
      budget: categoriesList.reduce((sum, category) => sum + category.budget, 0),
      budgetSpent: expenseMonth,
    },
  }
  return privateJson(c, body)
})

workspace.get('/search', async (c) => {
  const q = (c.req.query('q') ?? '').trim()
  if (q.length < 1) return privateJson(c, { transactions: [], categories: [], goals: [] })
  const db = c.get('db')
  const owner = c.get('user').sub
  const like = `%${q.replace(/[%_]/g, '')}%`
  const [transactions, categories, goals] = await db.batch([
    db
      .prepare(
        `SELECT t.id, t.label, t.amount, t.kind, t.date, c.name AS category_name
         FROM transactions t LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub
         WHERE t.owner_sub = ? AND t.label LIKE ? ORDER BY t.date DESC LIMIT 5`,
      )
      .bind(owner, like),
    db.prepare(`SELECT id, name, hue FROM categories WHERE owner_sub = ? AND name LIKE ? ORDER BY name LIMIT 5`).bind(owner, like),
    db.prepare(`SELECT id, name, target, saved, hue FROM goals WHERE owner_sub = ? AND name LIKE ? ORDER BY name LIMIT 5`).bind(owner, like),
  ])
  return privateJson(c, {
    transactions: (transactions.results as Record<string, unknown>[]).map((r) => ({
      id: r.id,
      label: r.label,
      amount: r.amount,
      kind: r.kind,
      date: r.date,
      categoryName: r.category_name,
    })),
    categories: categories.results,
    goals: goals.results,
  })
})
