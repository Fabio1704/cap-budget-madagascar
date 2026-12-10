import { id } from './db'

// Starting categories in ariary. Every budget starts at 0 Ar: the client sets
// each budget. Nothing creates sample transactions or goals any more.

const categorySeeds: Array<[name: string, hue: number]> = [
  ['Alimentation', 24],
  ['Logement', 220],
  ['Transport', 258],
  ['Loisirs', 322],
  ['Santé', 150],
  ['Abonnements', 40],
  ['Restaurants', 8],
  ['Shopping', 282],
  ['Éducation', 186],
  ['Factures', 45],
  ['Carburant', 12],
  ['Marché', 78],
  ['Cadeaux', 340],
  ['Famille', 20],
  ['Maison', 200],
  ['Beauté', 310],
  ['Sport', 120],
  ['Impôts', 260],
  ['Autres dépenses', 0],
  ['Revenus', 158],
  ['Salaire', 95],
  ['Freelance', 175],
  ['Ventes', 300],
  ['Remboursements', 140],
]

/** Creates every starting category at 0 Ar for a new space. */
export async function seedCategories(db: D1Database, owner: string) {
  const t = Date.now()
  await db.batch(
    categorySeeds.map(([name, hue]) =>
      db
        .prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)` )
        .bind(id(), owner, name, hue, t, t),
    ),
  )
}

// Old starter budgets, kept only to clear them from spaces created before
// new spaces started at 0 Ar. A budget the client changed on purpose is
// kept: only the exact old amount is cleared. Runs once per database.
const legacyStarterBudgets: Array<[name: string, amount: number]> = [
  ['Alimentation', 350000],
  ['Logement', 550000],
  ['Transport', 250000],
  ['Loisirs', 150000],
  ['Santé', 100000],
  ['Abonnements', 120000],
  ['Restaurants', 150000],
  ['Shopping', 120000],
  ['Éducation', 80000],
  ['Factures', 150000],
  ['Carburant', 180000],
  ['Marché', 90000],
  ['Cadeaux', 60000],
  ['Famille', 120000],
  ['Maison', 100000],
  ['Beauté', 40000],
  ['Sport', 50000],
]
const ZERO_LEGACY_KEY = 'starter-budgets-zero-v1'

export async function zeroLegacyStarterBudgets(db: D1Database): Promise<number> {
  const done = await db.prepare(`SELECT ran_at FROM maintenance WHERE key = ?`).bind(ZERO_LEGACY_KEY).first()
  if (done) return 0
  const t = Date.now()
  let changed = 0
  for (const [name, amount] of legacyStarterBudgets) {
    const result = await db
      .prepare(`UPDATE categories SET budget = 0, updated_at = ? WHERE LOWER(name) = LOWER(?) AND budget = ?`)
      .bind(t, name, amount)
      .run()
    changed += Number(result.meta.changes ?? 0)
  }
  await db
    .prepare(`INSERT INTO maintenance (key, ran_at) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET ran_at = excluded.ran_at`)
    .bind(ZERO_LEGACY_KEY, t)
    .run()
  return changed
}

/** Adds starter categories that an existing space does not have yet. Existing rows keep their budget and hue. New rows start at 0 Ar. */
export async function ensureStarterCategories(db: D1Database, owner: string): Promise<void> {
  await zeroLegacyStarterBudgets(db)
  const t = Date.now()
  const existing = await db.prepare(`SELECT LOWER(name) AS name FROM categories WHERE owner_sub = ?`).bind(owner).all<{ name: string }>()
  const have = new Set((existing.results ?? []).map((row) => String(row.name).toLowerCase()))
  const missing = categorySeeds.filter(([name]) => !have.has(name.toLowerCase()))
  if (missing.length === 0) return
  await db.batch(missing.map(([name, hue]) => db.prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)`).bind(id(), owner, name, hue, t, t)))
}

export async function clearWorkspace(db: D1Database, owner: string) {
  await db.batch([
    db.prepare(`DELETE FROM transactions WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM goals WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM categories WHERE owner_sub = ?`).bind(owner),
  ])
}
