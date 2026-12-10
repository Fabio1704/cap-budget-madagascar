import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Database, PiggyBank } from 'lucide-react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'

import { Button, Input, ThemeToggle } from '../components/ui'
import { api, useAuthStatus } from '../lib/api'

type Mode = 'register' | 'login'

// Two pages, one form each: /connexion signs in, /inscription creates the
// account. Real accounts of this site: e-mail and password in D1. The Worker
// creates the session cookie, so the data follows the person to any device.

function AuthLayout({ title, intro, children, footer }: { title: string; intro: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex flex-col justify-between p-8 sm:p-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[10px] bg-strong text-on-strong">
              <PiggyBank className="size-4.5" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Cap</span>
          </Link>
          <span className="flex items-center gap-1">
            <ThemeToggle />
            <Link to="/" className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-fg">
              <ArrowLeft className="size-3.5" />
              Accueil
            </Link>
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-sm py-10"
        >
          <h1 className="text-balance text-[30px] font-semibold leading-[1.12] tracking-[-0.025em]">{title}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">{intro}</p>
          {children}
          <div className="mt-5 text-[13px] text-muted">{footer}</div>
        </motion.div>

        <p className="text-[12.5px] text-faint">© {new Date().getFullYear()} Cap — Antananarivo</p>
      </div>

      <div className="relative hidden overflow-hidden bg-bg lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_30%,rgb(90_85_222/0.12),transparent),radial-gradient(40%_40%_at_20%_80%,rgb(29_154_102/0.1),transparent)]" />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-card bg-surface p-5 shadow-dialog"
        >
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-semibold">Budget de décembre</p>
            <span className="text-[12px] text-faint">Ce mois-ci</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              ['Revenus', '1 800 000 Ar', 'text-success'],
              ['Dépenses', '1 435 000 Ar', 'text-fg'],
              ['Épargne', '365 000 Ar', 'text-accent'],
            ].map(([label, value, tone]) => (
              <div key={label} className="rounded-[14px] bg-bg p-3">
                <p className="text-[12px] text-muted">{label}</p>
                <p className={`mt-1 text-[20px] font-semibold tracking-tight ${tone}`}>{value}</p>
              </div>
            ))}
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {[
              ['Alimentation', 72, '#e8843c'],
              ['Logement', 100, '#7f8ad6'],
              ['Restaurants', 54, '#e06b5d'],
              ['Loisirs', 38, '#b47ad6'],
            ].map(([label, ratio, color]) => (
              <li key={label as string} className="grid grid-cols-[100px_1fr_44px] items-center gap-3">
                <span className="text-[13px] text-muted">{label}</span>
                <span className="h-2 overflow-hidden rounded-[4px] bg-bg">
                  <span className="block h-full rounded-[4px]" style={{ width: `${ratio}%`, background: color as string }} />
                </span>
                <span className="text-right text-[12px] tabular-nums text-faint">{ratio} %</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between rounded-[14px] bg-bg px-4 py-3">
            <span className="text-[13px] font-medium">Vacances à Nosy Be</span>
            <span className="text-[12.5px] tabular-nums text-muted">2 300 000 / 4 000 000 Ar</span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

function useSubmit(mode: Mode) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const navigate = useNavigate()
  const client = useQueryClient()

  const submit = async (payload: { email: string; password: string; name?: string }) => {
    setPending(true)
    setError(null)
    try {
      await api(`/auth/${mode}`, { method: 'POST', json: payload })
      await client.invalidateQueries()
      navigate('/tableau-de-bord', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  return { error, pending, submit }
}

// One click, handled by the Worker: it opens Google, then comes back here.
function GoogleButton() {
  return (
    <>
      <a
        href="/api/auth/google"
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-control border border-line bg-surface px-4 text-[13.5px] font-medium transition hover:bg-surface-2"
      >
        <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden="true">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8Z" />
          <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.7l4-3Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8Z" />
        </svg>
        Continuer avec Google
      </a>
      <div className="my-4 flex items-center gap-3 text-[12px] text-faint">
        <span className="h-px flex-1 bg-line" />
        ou
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  )
}

export function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { error, pending, submit } = useSubmit('login')
  const status = useAuthStatus()
  const oauthError = new URLSearchParams(window.location.search).get('erreur')

  return (
    <AuthLayout
      title="Bon retour sur Cap"
      intro="Connectez-vous pour retrouver vos dépenses, budgets et objectifs."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/inscription" className="font-medium text-fg underline underline-offset-2">
            Créer un compte
          </Link>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit({ email, password })
        }}
        className="mt-6 flex flex-col gap-3.5"
      >
        {status.data?.google && <GoogleButton />}
        <label className="block" htmlFor="login-email">
          <span className="mb-1.5 block text-[13px] font-medium">Adresse e-mail</span>
          <Input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.mg" />
        </label>
        <label className="block" htmlFor="login-password">
          <span className="mb-1.5 block text-[13px] font-medium">Mot de passe</span>
          <Input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Votre mot de passe"
          />
        </label>
        {(error || oauthError) && (
          <p className="text-[13px] text-danger">
            {error ?? 'La connexion Google n’a pas abouti. Réessayez, ou utilisez votre mot de passe.'}
          </p>
        )}
        <Button variant="primary" type="submit" loading={pending} className="mt-1 w-full">
          Se connecter
          {!pending && <ArrowRight />}
        </Button>
      </form>
      <p className="mt-4 text-[12.5px] leading-relaxed text-faint">
        Mot de passe oublié ?{' '}
        <Link to="/mot-de-passe-oublie" className="font-medium text-fg underline underline-offset-2">
          Recevez un lien par e-mail
        </Link>
        .
      </p>
    </AuthLayout>
  )
}

export function SignUp() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { error, pending, submit } = useSubmit('register')

  return (
    <AuthLayout
      title="Créez votre compte"
      intro="Vos dépenses, budgets et objectifs en ariary, gardés sur tous vos appareils."
      footer={
        <>
          Vous avez déjà un compte ?{' '}
          <Link to="/connexion" className="font-medium text-fg underline underline-offset-2">
            Se connecter
          </Link>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit({ email, password, name })
        }}
        className="mt-6 flex flex-col gap-3.5"
      >
        <label className="block" htmlFor="signup-name">
          <span className="mb-1.5 block text-[13px] font-medium">Votre nom</span>
          <Input id="signup-name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rakoto" />
        </label>
        <label className="block" htmlFor="signup-email">
          <span className="mb-1.5 block text-[13px] font-medium">Adresse e-mail</span>
          <Input id="signup-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.mg" />
        </label>
        <label className="block" htmlFor="signup-password">
          <span className="mb-1.5 block text-[13px] font-medium">Mot de passe</span>
          <Input
            id="signup-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8 caractères au moins"
          />
        </label>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button variant="primary" type="submit" loading={pending} className="mt-1 w-full">
          Créer mon compte
          {!pending && <ArrowRight />}
        </Button>
      </form>
      <p className="mt-4 text-[12.5px] leading-relaxed text-faint">
        Un espace invité de ce navigateur est repris automatiquement si vous en avez un.
      </p>
    </AuthLayout>
  )
}

export function SetupNeeded({ message }: { message: string }) {
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-card bg-surface-2 text-muted">
          <Database className="size-5" />
        </div>
        <h1 className="mt-4 text-[20px] font-semibold tracking-tight">Presque prêt</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{message}</p>
        <p className="mt-4 text-[13px] text-faint">Dans Freebuff, demandez à l’agent d’ajouter un stockage D1 nommé DB, puis redéployez.</p>
      </div>
    </div>
  )
}
