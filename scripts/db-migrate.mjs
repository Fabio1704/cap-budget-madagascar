// Applique les fichiers de db/migrations dans l'ordre de leur nom.
// Usage : node --env-file=.env scripts/db-migrate.mjs
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import pg from 'pg'

const dir = path.join(process.cwd(), 'db', 'migrations')

if (!process.env.DATABASE_URL) {
  console.log('DATABASE_URL manquant : ajoutez-le au fichier .env.')
  process.exit(1)
}

const files = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 })

try {
  for (const file of files) {
    await pool.query(await readFile(path.join(dir, file), 'utf8'))
    console.log(`appliqué ${file}`)
  }
  const { rows } = await pool.query('select count(*)::int as rows from goals')
  console.log(`lignes dans goals : ${rows[0].rows}`)
} finally {
  await pool.end()
}
