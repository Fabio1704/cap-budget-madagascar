import type { MiddlewareHandler } from 'hono'

import type { AppContext } from './env'

// Schema lives with the Worker: D1 has no migration tool on Freebuff Sites, so
// tables are created on the first request of each isolate (cheap: one batch of
// IF NOT EXISTS statements). Add new statements at the end for new columns or
// tables; never edit existing ones in place once deployed.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS workspaces (
    owner_sub TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    seeded_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    name TEXT NOT NULL,
    hue INTEGER NOT NULL DEFAULT 220,
    budget INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS categories_owner ON categories(owner_sub, name)`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    label TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    kind TEXT NOT NULL DEFAULT 'expense',
    category_id TEXT,
    date TEXT NOT NULL,
    note TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS transactions_owner ON transactions(owner_sub, date DESC)`,
  `CREATE INDEX IF NOT EXISTS transactions_category ON transactions(owner_sub, category_id)`,
  `CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    name TEXT NOT NULL,
    target INTEGER NOT NULL DEFAULT 0,
    saved INTEGER NOT NULL DEFAULT 0,
    target_date TEXT,
    hue INTEGER NOT NULL DEFAULT 220,
    note TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS goals_owner ON goals(owner_sub, created_at DESC)`,
  // Last use of each anonymous space, so inactive ones can be deleted.
  `CREATE TABLE IF NOT EXISTS demo_activity (
    owner_sub TEXT PRIMARY KEY,
    last_seen_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS demo_activity_seen ON demo_activity(last_seen_at)`,
  // Real accounts of the site (e-mail + password) and their sessions.
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id)`,
  `CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at)`,
  // One row per "mot de passe oublié" e-mail. Only a hash of the link token is
  // kept, so a database copy cannot be used to reset a password.
  `CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS password_resets_account ON password_resets(account_id)`,
  `CREATE TABLE IF NOT EXISTS login_throttle (
    key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  )`,
  // Small bookkeeping table (last cleanup run).
  `CREATE TABLE IF NOT EXISTS maintenance (
    key TEXT PRIMARY KEY,
    ran_at INTEGER NOT NULL
  )`,
  // One pending sign-up code per address. Only a hash of the 6-digit code is
  // kept, so a database copy cannot be used to confirm a fake address.
  `CREATE TABLE IF NOT EXISTS email_verifications (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
]

const ready = new WeakMap<D1Database, Promise<void>>()

export function ensureSchema(db: D1Database): Promise<void> {
  let pending = ready.get(db)
  if (!pending) {
    pending = db.batch(SCHEMA.map((sql) => db.prepare(sql))).then(() => undefined).catch((error) => {
      ready.delete(db)
      throw error
    })
    ready.set(db, pending)
  }
  return pending
}

/** Rejects early with a clear message when the database binding is missing. */
export const requireDb: MiddlewareHandler<AppContext> = async (c, next) => {
  const db = c.env.DB
  if (!db) {
    return c.json(
      { error: 'database_missing', message: "Aucune base de données n'est connectée. Ajoutez un stockage D1 nommé DB puis redéployez." },
      503,
    )
  }
  await ensureSchema(db)
  c.set('db', db)
  await next()
}

export const id = () => crypto.randomUUID()
export const now = () => Date.now()

export function hueFor(text: string): number {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

type Row = Record<string, unknown>

export function mapCategory(r: Row) {
  return {
    id: r.id as string,
    name: r.name as string,
    hue: Number(r.hue ?? 220),
    budget: Number(r.budget ?? 0),
    ...(r.spent !== undefined ? { spent: Number(r.spent ?? 0) } : {}),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export function mapTransaction(r: Row) {
  return {
    id: r.id as string,
    label: r.label as string,
    amount: Number(r.amount ?? 0),
    kind: r.kind as 'expense' | 'income',
    categoryId: (r.category_id as string | null) ?? null,
    categoryName: (r.category_name as string | null) ?? null,
    categoryHue: r.category_hue === null || r.category_hue === undefined ? null : Number(r.category_hue),
    date: r.date as string,
    note: (r.note as string | null) ?? null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export function mapGoal(r: Row) {
  return {
    id: r.id as string,
    name: r.name as string,
    target: Number(r.target ?? 0),
    saved: Number(r.saved ?? 0),
    targetDate: (r.target_date as string | null) ?? null,
    hue: Number(r.hue ?? 220),
    note: (r.note as string | null) ?? null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export function monthKey(offset = 0): string {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1)).toISOString().slice(0, 7)
}

export function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
}

export const TRANSACTION_SELECT = `
  SELECT t.*, c.name AS category_name, c.hue AS category_hue
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub`
