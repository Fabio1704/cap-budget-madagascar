import { Loader2, ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { EditorialAuth } from '../components/EditorialAuth'
import { Magnetic } from '../components/Magnetic'
import { Input } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'
import { api } from '../lib/api'

// Two steps. First the person gives the e-mail of the account and the site
// sends one link. The link comes back here with ?token=… and the second step
// asks the new password.
export function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)

  const send = async (payload: { email: string }) => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/forgot', { method: 'POST', json: payload })
      setSent(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  const change = async (payload: { token: string; password: string }) => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/reset', { method: 'POST', json: payload })
      setDone(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  const title = token ? <>Nouveau <em>mot de passe.</em></> : <>Mot de passe <em>oublié&nbsp;?</em></>
  const intro = token
    ? 'Choisissez un nouveau mot de passe. Toutes les anciennes connexions seront fermées.'
    : 'Entrez l’adresse de votre compte. Nous vous envoyons un lien pour choisir un nouveau mot de passe.'

  return (
    <EditorialAuth
      title={title}
      intro={intro}
      visualTitle={token ? 'Votre espace reste à vous.' : 'Retrouvons l’accès à vos projets.'}
      visualText="Vos données financières restent privées et protégées."
      footer={
        <>
          Vous avez déjà accès ?{' '}
          <Link to="/connexion">Se connecter</Link>
        </>
      }
    >
      {token ? (
        done ? (
          <div className="ed-notice">
            <strong>Mot de passe changé.</strong>
            <p>Vous pouvez vous connecter avec le nouveau.</p>
            <Link to="/connexion">Se connecter</Link>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void change({ token, password })
            }}
            className="ed-form"
          >
            <label className="ed-field" htmlFor="reset-password">
              <span className="ed-field-label">Nouveau mot de passe</span>
              <PasswordInput
                id="reset-password"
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
                {pending ? <><Loader2 size={16} className="animate-spin" /> Enregistrement…</> : <>Changer le mot de passe <ArrowUpRight size={16} /></>}
              </button>
            </Magnetic>
          </form>
        )
      ) : sent ? (
        <div className="ed-notice">
          <strong>Regardez votre boîte e-mail.</strong>
          <p>
            Si un compte existe avec cette adresse, le lien arrive dans une minute. Il reste valable une heure.
          </p>
          <Link to="/connexion">Retour à la connexion</Link>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void send({ email })
          }}
          className="ed-form"
        >
          <label className="ed-field" htmlFor="reset-email">
            <span className="ed-field-label">Adresse e-mail du compte</span>
            <Input
              id="reset-email"
              className="ed-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.mg"
            />
          </label>
          {error && <p role="alert" className="ed-auth-error">{error}</p>}
          <Magnetic strength={4} className="ed-submit-wrap">
            <button type="submit" className="ed-pill ed-submit" disabled={pending}>
              {pending ? <><Loader2 size={16} className="animate-spin" /> Envoi…</> : <>Envoyer le lien <ArrowUpRight size={16} /></>}
            </button>
          </Magnetic>
        </form>
      )}
    </EditorialAuth>
  )
}
