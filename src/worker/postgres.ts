import { Pool } from 'pg'

// Server-only: this module must never be imported by a page or any other
// browser file, because it holds the Prisma Postgres connection.
//
// One pool for the whole process. The dev server can evaluate a module again
// after a reload, so the pool lives on globalThis instead of the module scope.
// DATABASE_URL is read when the pool is first needed, so a missing value gives a
// clear error instead of breaking the import.
declare const process: { env: Record<string, string | undefined> }

const holder = globalThis as typeof globalThis & { __crmPostgresPool?: Pool }

export function pool(): Pool {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error("DATABASE_URL n'est pas défini : ajoutez-le au fichier .env ignoré par Git.")
  }
  let shared = holder.__crmPostgresPool
  if (!shared) {
    shared = new Pool({ connectionString: url, max: 5 })
    holder.__crmPostgresPool = shared
  }
  return shared
}
