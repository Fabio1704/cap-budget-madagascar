import { hueFor, id } from './db'

// Starter data in ariary. Dates follow the current month, so the dashboard
// always shows a busy month and five months of history.

const categorySeeds: Array<[name: string, hue: number, budget: number]> = [
  ['Alimentation', 24, 350000],
  ['Logement', 220, 550000],
  ['Transport', 258, 250000],
  ['Loisirs', 322, 150000],
  ['Santé', 150, 100000],
  ['Abonnements', 40, 120000],
  ['Restaurants', 8, 150000],
  ['Shopping', 282, 120000],
  ['Éducation', 186, 80000],
  ['Factures', 45, 150000],
  ['Carburant', 12, 180000],
  ['Marché', 78, 90000],
  ['Cadeaux', 340, 60000],
  ['Famille', 20, 120000],
  ['Maison', 200, 100000],
  ['Beauté', 310, 40000],
  ['Sport', 120, 50000],
  ['Impôts', 260, 0],
  ['Autres dépenses', 0, 0],
  ['Revenus', 158, 0],
  ['Salaire', 95, 0],
  ['Freelance', 175, 0],
  ['Ventes', 300, 0],
  ['Remboursements', 140, 0],
]

const monthly: Array<{ label: string; amount: number; category: string; day: number; kind?: 'income' }> = [
  { label: 'Salaire', amount: 1800000, category: 'Revenus', day: 1, kind: 'income' },
  { label: 'Loyer', amount: 450000, category: 'Logement', day: 2 },
  { label: 'Transport en commun', amount: 60000, category: 'Transport', day: 3 },
  { label: 'Courses — Shoprite', amount: 160000, category: 'Alimentation', day: 4 },
  { label: 'Marché d’Analakely', amount: 60000, category: 'Alimentation', day: 7 },
  { label: 'Carburant', amount: 150000, category: 'Transport', day: 7 },
  { label: 'Épicerie du quartier', amount: 80000, category: 'Alimentation', day: 9 },
  { label: 'Déjeuner en ville', amount: 45000, category: 'Restaurants', day: 6 },
  { label: 'Internet fibre', amount: 95000, category: 'Abonnements', day: 5 },
  { label: 'Forfait mobile', amount: 30000, category: 'Abonnements', day: 6 },
  { label: 'JIRAMA — électricité', amount: 85000, category: 'Logement', day: 8 },
  { label: 'Assurance habitation', amount: 45000, category: 'Logement', day: 10 },
  { label: 'Salle de sport', amount: 60000, category: 'Loisirs', day: 1 },
  { label: 'Pharmacie', amount: 30000, category: 'Santé', day: 9 },
  { label: 'Librairie', amount: 25000, category: 'Loisirs', day: 10 },
  { label: 'Canal+', amount: 45000, category: 'Abonnements', day: 12 },
  { label: 'Streaming musique', amount: 15000, category: 'Abonnements', day: 14 },
  { label: 'Cinéma', amount: 20000, category: 'Loisirs', day: 11 },
  { label: 'Restaurant en famille', amount: 60000, category: 'Restaurants', day: 15 },
  { label: 'Vêtements', amount: 70000, category: 'Shopping', day: 13 },
  { label: 'Coiffeur', amount: 30000, category: 'Shopping', day: 18 },
  { label: 'Weekend — taxi-brousse', amount: 80000, category: 'Transport', day: 20 },
]

const goalSeeds: Array<[name: string, target: number, saved: number, months: number, note: string]> = [
  ['Fonds d’urgence', 10000000, 6400000, 0, 'Six mois de charges, au cas où.'],
  ['Vacances à Nosy Be', 4000000, 2300000, 8, 'Deux semaines en famille.'],
  ['Nouvel ordinateur', 3000000, 1550000, 4, 'Remplacer le portable de 2019.'],
  ['Apport terrain', 20000000, 7500000, 18, 'Pour construire plus tard.'],
]

/** Budgets de départ, sans transactions : un espace démarre vide mais utilisable. */
export async function seedCategories(db: D1Database, owner: string) {
  const t = Date.now()
  await db.batch(
    categorySeeds.map(([name, hue, budget]) =>
      db
        .prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(id(), owner, name, hue, budget, t, t),
    ),
  )
}

/** Adds starter categories that an existing space does not have yet. Existing rows keep their budget and hue. */
export async function ensureStarterCategories(db: D1Database, owner: string): Promise<void> {
  const t = Date.now()
  const existing = await db.prepare(`SELECT LOWER(name) AS name FROM categories WHERE owner_sub = ?`).bind(owner).all<{ name: string }>()
  const have = new Set((existing.results ?? []).map((row) => String(row.name).toLowerCase()))
  const missing = categorySeeds.filter(([name]) => !have.has(name.toLowerCase()))
  if (missing.length === 0) return
  await db.batch(missing.map(([name, hue, budget]) => db.prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(id(), owner, name, hue, budget, t, t)))
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export async function seedWorkspace(db: D1Database, owner: string) {
  const t = Date.now()
  const statements: D1PreparedStatement[] = []
  const categoryIds = new Map<string, string>()

  for (const [name, hue, budget] of categorySeeds) {
    const categoryId = id()
    categoryIds.set(name, categoryId)
    statements.push(
      db
        .prepare(`INSERT INTO categories (id, owner_sub, name, hue, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(categoryId, owner, name, hue, budget, t, t),
    )
  }

  const today = new Date()
  const todayKey = iso(today)
  for (let offset = 5; offset >= 0; offset--) {
    const incomeExtra = offset === 3 || offset === 1
    for (const item of monthly) {
      const date = new Date(today.getFullYear(), today.getMonth() - offset, item.day)
      const key = iso(date)
      if (key > todayKey) continue
      const kind = item.kind ?? 'expense'
      statements.push(
        db
          .prepare(`INSERT INTO transactions (id, owner_sub, label, amount, kind, category_id, date, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(id(), owner, item.label, item.amount, kind, categoryIds.get(item.category) ?? null, key, null, t - offset * 86_400_000, t - offset * 86_400_000),
      )
    }
    if (incomeExtra) {
      const date = new Date(today.getFullYear(), today.getMonth() - offset, 20)
      const key = iso(date)
      if (key <= todayKey) {
        statements.push(
          db
            .prepare(`INSERT INTO transactions (id, owner_sub, label, amount, kind, category_id, date, note, created_at, updated_at) VALUES (?, ?, ?, ?, 'income', ?, ?, ?, ?, ?)`)
            .bind(id(), owner, 'Mission freelance', 250000, categoryIds.get('Revenus') ?? null, key, null, t - offset * 86_400_000, t - offset * 86_400_000),
        )
      }
    }
  }

  for (const [name, target, saved, months, note] of goalSeeds) {
    const targetDate = months > 0 ? iso(new Date(today.getFullYear(), today.getMonth() + months, 28)) : null
    statements.push(
      db
        .prepare(`INSERT INTO goals (id, owner_sub, name, target, saved, target_date, hue, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(id(), owner, name, target, saved, targetDate, hueFor(name), note, t, t),
    )
  }

  // D1 allows a batch of prepared statements; keep chunks small.
  for (let i = 0; i < statements.length; i += 40) {
    await db.batch(statements.slice(i, i + 40))
  }
}

export async function clearWorkspace(db: D1Database, owner: string) {
  await db.batch([
    db.prepare(`DELETE FROM transactions WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM goals WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM categories WHERE owner_sub = ?`).bind(owner),
    db.prepare(`UPDATE workspaces SET seeded_at = NULL WHERE owner_sub = ?`).bind(owner),
  ])
}
