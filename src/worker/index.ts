import { Hono } from 'hono'

import { authMode, getAuth, requireUser } from './auth'
import { requireDb } from './db'
import type { AppContext, Env } from './env'
import { categories } from './routes/categories'
import { accounts } from './routes/accounts'
import { goals } from './routes/goals'
import { transactions } from './routes/transactions'
import { workspace } from './routes/workspace'

const app = new Hono<AppContext>()

// Public: lets the app know how to sign in before any private call.
app.get('/api/auth/status', (c) => {
  const mode = authMode(c.env, c.req.raw)
  c.header('Cache-Control', 'private, no-store')
  return c.json({
    mode,
    database: Boolean(c.env.DB),
    accounts: true,
    // The sign-in page shows a button only when the site can use it.
    google: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    email: Boolean(c.env.BREVO_API_KEY || c.env.RESEND_API_KEY),
  })
})

app.get('/api/health', (c) => c.json({ ok: true }))

const api = new Hono<AppContext>()
// Public on purpose: a visitor must be able to create an account.
app.route('/api/auth', accounts)
api.use('*', requireUser, requireDb)
api.route('/', workspace)
api.route('/transactions', transactions)
api.route('/categories', categories)
api.route('/goals', goals)
app.route('/api', api)

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Une erreur est survenue.' }, 500)
})

app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: 'Introuvable.' }, 404) : c.env.ASSETS.fetch(c.req.raw)))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Sign in with Freebuff owns /auth/freebuff/* and keeps sessions fresh. It
    // wraps the whole app once per isolate; without a client ID the app falls
    // back to the loopback development user (see auth.ts).
    const auth = getAuth(env)
    const handler = (req: Request) => Promise.resolve(app.fetch(req, env, ctx))
    return auth ? auth.wrap(handler)(request) : handler(request)
  },
}
