import type { FreebuffUser } from '@freebuff/auth'

import type { AuthKind } from './auth'

export interface Env {
  ASSETS: Fetcher
  // Attached by Freebuff Sites once provisioned (sites_add_storage). Optional so
  // the app can explain what is missing instead of crashing.
  DB?: D1Database
  FILES?: R2Bucket
  // Injected on deploy once Sign in with Freebuff is enabled (sites_enable_auth).
  FREEBUFF_CLIENT_ID?: string
  FREEBUFF_ISSUER?: string
  APP_ORIGIN?: string
  // The password e-mail leaves by Brevo when BREVO_API_KEY is set, otherwise by
  // Resend. Without either key the reset page says so. MAIL_FROM is the sender.
  BREVO_API_KEY?: string
  RESEND_API_KEY?: string
  MAIL_FROM?: string
  // Google sign-in. Set both to show the button; the redirect URI is
  // <site>/api/auth/google/callback.
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
}

export type Variables = {
  user: FreebuffUser
  db: D1Database
  // How this visitor is identified: site account, Freebuff, local dev or guest.
  authKind: AuthKind
}

export type AppContext = { Bindings: Env; Variables: Variables }
