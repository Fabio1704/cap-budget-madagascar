import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Database, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { EditorialAuth } from '../components/EditorialAuth'
import { Magnetic } from '../components/Magnetic'
import { Input } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'
import { api, useAuthStatus } from '../lib/api'

type Mode = 'register' | 'login'

// Two pages, one form each: /connexion signs in, /inscription creates the
// account. Real accounts of this site: e-mail and password in D1. The Worker
// creates the session cookie, so the data follows the person to any device.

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
      <a href="/api/auth/google" className="ed-google">
        <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden="true">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8Z" />
          <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.7l4-3Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8Z" />
        </svg>
        Continuer avec Google
      </a>
      <div className="ed-sep">
        <span />
        ou
        <span />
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
    <EditorialAuth
      title={<>Bon retour <em>sur Cap.</em></>}
      intro="Connectez-vous pour retrouver vos dépenses, budgets et objectifs."
      visualTitle="Retrouvez votre équilibre."
      visualText="Vos revenus, vos dépenses et votre épargne vous attendent."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/inscription">Créer un compte</Link>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit({ email, password })
        }}
        className="ed-form"
      >
        {status.data?.google && <GoogleButton />}
        <label className="ed-field" htmlFor="login-email">
          <span className="ed-field-label">Adresse e-mail</span>
          <Input
            id="login-email"
            className="ed-input"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@exemple.mg"
          />
        </label>
        <label className="ed-field" htmlFor="login-password">
          <span className="ed-field-label">Mot de passe</span>
          <PasswordInput
            id="login-password"
            className="ed-input"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Votre mot de passe"
          />
        </label>
        {(error || oauthError) && (
          <p role="alert" className="ed-auth-error">
            {error ?? 'La connexion Google n’a pas abouti. Réessayez, ou utilisez votre mot de passe.'}
          </p>
        )}
        <Magnetic strength={4} className="ed-submit-wrap">
          <button type="submit" className="ed-pill ed-submit" disabled={pending}>
            {pending ? <><Loader2 size={16} className="animate-spin" /> Connexion…</> : <>Se connecter <ArrowUpRight size={16} /></>}
          </button>
        </Magnetic>
      </form>
      <p className="ed-auth-footer">
        Mot de passe oublié ? <Link to="/mot-de-passe-oublie">Recevez un lien par e-mail</Link>.
      </p>
    </EditorialAuth>
  )
}

export function SignUp() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const navigate = useNavigate()
  const client = useQueryClient()

  const sendCode = async () => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/register/send-code', { method: 'POST', json: { email } })
      setStep('code')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  const createAccount = async () => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/register', { method: 'POST', json: { email, password, name, code } })
      await client.invalidateQueries()
      navigate('/tableau-de-bord', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  return (
    <EditorialAuth
      title={<>Créez <em>votre compte.</em></>}
      intro="Vos dépenses, budgets et objectifs en ariary, gardés sur tous vos appareils."
      visualTitle="Un premier pas vers vos projets."
      visualText="Créez votre espace et commencez à suivre votre argent en ariary."
      footer={
        <>
          Vous avez déjà un compte ?{' '}
          <Link to="/connexion">Se connecter</Link>
        </>
      }
    >
      {step === 'email' ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void sendCode()
          }}
          className="ed-form"
        >
          <label className="ed-field" htmlFor="signup-email">
            <span className="ed-field-label">Adresse e-mail</span>
            <Input
              id="signup-email"
              className="ed-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@gmail.com"
            />
            <span className="ed-field-hint">Adresse Gmail uniquement, par exemple vous@gmail.com. Nous enverrons un code à 6 chiffres à cette adresse.</span>
          </label>
          {error && <p role="alert" className="ed-auth-error">{error}</p>}
          <Magnetic strength={4} className="ed-submit-wrap">
            <button type="submit" className="ed-pill ed-submit" disabled={pending}>
              {pending ? <><Loader2 size={16} className="animate-spin" /> Envoi…</> : <>Recevoir le code <ArrowUpRight size={16} /></>}
            </button>
          </Magnetic>
        </form>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void createAccount()
          }}
          className="ed-form"
        >
          <p className="ed-auth-note">
            Nous avons envoyé un code à 6 chiffres à <strong style={{ color: 'var(--ed-ink)', fontWeight: 500 }}>{email}</strong>. Il est valable 15 minutes.
          </p>
          <label className="ed-field" htmlFor="signup-code">
            <span className="ed-field-label">Code reçu par e-mail</span>
            <Input
              id="signup-code"
              className="ed-input"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
            />
          </label>
          <label className="ed-field" htmlFor="signup-name">
            <span className="ed-field-label">Votre nom</span>
            <Input id="signup-name" className="ed-input" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rakoto" />
          </label>
          <label className="ed-field" htmlFor="signup-password">
            <span className="ed-field-label">Mot de passe</span>
            <PasswordInput
              id="signup-password"
              className="ed-input"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8 caractères au moins"
            />
          </label>
          {error && <p role="alert" className="ed-auth-error">{error}</p>}
          <Magnetic strength={4} className="ed-submit-wrap">
            <button type="submit" className="ed-pill ed-submit" disabled={pending}>
              {pending ? <><Loader2 size={16} className="animate-spin" /> Création…</> : <>Créer mon compte <ArrowUpRight size={16} /></>}
            </button>
          </Magnetic>
          <div className="ed-inline-actions">
            <button type="button" onClick={() => void sendCode()} disabled={pending}>
              Renvoyer le code
            </button>
            <button type="button" onClick={() => { setStep('email'); setError(null) }} disabled={pending}>
              Changer d’adresse
            </button>
          </div>
        </form>
      )}
      <p className="ed-auth-note">
        Un espace invité de ce navigateur est repris automatiquement si vous en avez un.
      </p>
    </EditorialAuth>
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
