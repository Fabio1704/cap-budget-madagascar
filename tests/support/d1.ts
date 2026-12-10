import { Database } from 'bun:sqlite'

// Minimal D1 shim over an in-memory SQLite database, enough for the server SQL.
export function fakeD1(sqlite: Database): D1Database {
  const prepare = (query: string) => {
    let params: unknown[] = []
    const statement = {
      bind: (...args: unknown[]) => {
        params = args
        return statement
      },
      run: async () => {
        const result = sqlite.query(query).run(...(params as never[]))
        return { success: true, meta: { changes: result.changes } }
      },
      first: async (column?: string) => {
        const row = sqlite.query(query).get(...(params as never[])) as Record<string, unknown> | null
        if (!row) return null
        return column ? row[column] : row
      },
      all: async () => ({ results: sqlite.query(query).all(...(params as never[])), success: true }),
    }
    return statement
  }
  return {
    prepare,
    batch: async (statements: { run: () => Promise<unknown> }[]) => {
      const out = []
      for (const statement of statements) out.push(await statement.run())
      return out
    },
  } as unknown as D1Database
}

export function memoryDb() {
  const sqlite = new Database(':memory:')
  return { sqlite, db: fakeD1(sqlite) }
}
