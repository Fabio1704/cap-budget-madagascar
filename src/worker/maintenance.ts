import { now } from './db'

// An anonymous space lives in a cookie. Without a sweep, every visitor leaves a
// workspace behind forever, so the database would grow without limit.
export const DEMO_TTL_MS = 30 * 24 * 60 * 60 * 1000
// A sweep runs at most this often across the whole deployment.
const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000
// Bounded work per sweep, so one request never does a long delete.
const SWEEP_BATCH = 500
const SWEEP_KEY = 'demo-purge'

/** Records that a demo visitor is still using their space. */
export async function touchDemoWorkspace(db: D1Database, owner: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO demo_activity (owner_sub, last_seen_at) VALUES (?, ?)
       ON CONFLICT(owner_sub) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
    )
    .bind(owner, now())
    .run()
}

/**
 * Deletes anonymous spaces with no activity for longer than the TTL. A space
 * created before the activity table existed falls back to its creation date.
 */
export async function purgeInactiveDemoWorkspaces(db: D1Database, ttlMs = DEMO_TTL_MS): Promise<number> {
  const cutoff = now() - ttlMs
  const stale = await db
    .prepare(
      `SELECT w.owner_sub AS owner_sub FROM workspaces w
       LEFT JOIN demo_activity a ON a.owner_sub = w.owner_sub
       WHERE w.owner_sub LIKE 'demo:%' AND COALESCE(a.last_seen_at, w.created_at) < ?
       LIMIT ${SWEEP_BATCH}`,
    )
    .bind(cutoff)
    .all<{ owner_sub: string }>()
  const owners = (stale.results ?? []).map((row) => row.owner_sub)
  if (owners.length === 0) return 0
  const marks = owners.map(() => '?').join(', ')
  await db.batch([
    db.prepare(`DELETE FROM transactions WHERE owner_sub IN (${marks})`).bind(...owners),
    db.prepare(`DELETE FROM goals WHERE owner_sub IN (${marks})`).bind(...owners),
    db.prepare(`DELETE FROM categories WHERE owner_sub IN (${marks})`).bind(...owners),
    db.prepare(`DELETE FROM demo_activity WHERE owner_sub IN (${marks})`).bind(...owners),
    db.prepare(`DELETE FROM workspaces WHERE owner_sub IN (${marks})`).bind(...owners),
  ])
  return owners.length
}

/** Drops expired sessions and finished login-attempt windows. */
export async function purgeExpiredAuth(db: D1Database): Promise<void> {
  const t = now()
  await db.batch([
    db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(t),
    db.prepare(`DELETE FROM login_throttle WHERE reset_at < ?`).bind(t),
  ])
}

/** Runs one sweep, no more than once per interval. Returns the removed count. */
export async function maybePurgeInactiveDemo(db: D1Database): Promise<number> {
  const last = await db.prepare(`SELECT ran_at FROM maintenance WHERE key = ?`).bind(SWEEP_KEY).first<{ ran_at: number }>()
  if (last && now() - Number(last.ran_at) < SWEEP_INTERVAL_MS) return 0
  await db
    .prepare(
      `INSERT INTO maintenance (key, ran_at) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET ran_at = excluded.ran_at`,
    )
    .bind(SWEEP_KEY, now())
    .run()
  await purgeExpiredAuth(db)
  return purgeInactiveDemoWorkspaces(db)
}
