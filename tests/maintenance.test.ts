import { expect, test } from 'bun:test'
import type { Database } from 'bun:sqlite'

import { ensureSchema, now } from '../src/worker/db'
import { DEMO_TTL_MS, maybePurgeInactiveDemo, purgeInactiveDemoWorkspaces, touchDemoWorkspace } from '../src/worker/maintenance'
import { memoryDb } from './support/d1'

async function addWorkspace(db: D1Database, sqlite: Database, owner: string, createdAt: number) {
  await ensureSchema(db)
  sqlite.query(`INSERT INTO workspaces (owner_sub, name, created_at) VALUES (?, 'Mon budget', ?)`).run(owner, createdAt)
  sqlite
    .query(`INSERT INTO transactions (id, owner_sub, label, amount, kind, date, created_at, updated_at) VALUES (?, ?, 'Test', 1000, 'expense', '2026-12-01', ?, ?)`)
    .run(crypto.randomUUID(), owner, createdAt, createdAt)
  sqlite
    .query(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, 'Test', 10, 1000, ?, ?)`)
    .run(crypto.randomUUID(), owner, createdAt, createdAt)
}

const count = (sqlite: Database, table: string, owner: string) =>
  Number((sqlite.query(`SELECT COUNT(*) AS n FROM ${table} WHERE owner_sub = ?`).get(owner) as { n: number }).n)

test('inactive demo spaces are deleted, used ones and accounts are kept', async () => {
  const { sqlite, db } = memoryDb()
  const old = now() - DEMO_TTL_MS - 60_000
  const used = 'demo:' + crypto.randomUUID()
  const stale = 'demo:' + crypto.randomUUID()
  const account = 'user-123'

  await addWorkspace(db, sqlite, used, old)
  await addWorkspace(db, sqlite, stale, old)
  await addWorkspace(db, sqlite, account, old)
  // One visitor was here today; the other only has the old creation date.
  await touchDemoWorkspace(db, used)

  expect(await purgeInactiveDemoWorkspaces(db)).toBe(1)
  expect(count(sqlite, 'workspaces', stale)).toBe(0)
  expect(count(sqlite, 'transactions', stale)).toBe(0)
  expect(count(sqlite, 'categories', stale)).toBe(0)
  expect(count(sqlite, 'workspaces', used)).toBe(1)
  expect(count(sqlite, 'transactions', used)).toBe(1)
  expect(count(sqlite, 'workspaces', account)).toBe(1)
})

test('a fresh visitor space survives the sweep and the sweep is throttled', async () => {
  const { sqlite, db } = memoryDb()
  const visitor = 'demo:' + crypto.randomUUID()
  await addWorkspace(db, sqlite, visitor, now())
  await touchDemoWorkspace(db, visitor)

  expect(await maybePurgeInactiveDemo(db)).toBe(0)
  expect(count(sqlite, 'workspaces', visitor)).toBe(1)

  // A second call within the interval does nothing, even with stale data.
  sqlite.query(`UPDATE demo_activity SET last_seen_at = ?`).run(now() - DEMO_TTL_MS - 1000)
  expect(await maybePurgeInactiveDemo(db)).toBe(0)
  expect(count(sqlite, 'workspaces', visitor)).toBe(1)
})
